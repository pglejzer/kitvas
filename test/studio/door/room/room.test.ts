// The room by itself, over connections that are stand-ins: what is told to whom, and how much of it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LiveSocket } from '../../../../src/shared/deps/ws.ts';
import { MAX_LIST_PLACE } from '../../../../src/shared/values/paths.ts';
import type { HostMessage, RoomMessage, Show } from '../../../../src/shared/values/share.ts';
import { createRoom, HOST, type Room } from '../../../../src/studio/door/room/room.ts';
import { fakeClock } from '../../../helpers/studio/fake-clock.ts';
import { fakeDraft, SHOW } from '../door-setup.ts';

/** A connection of which each send stays on its way until `flush`, when it is `slow`. */
function fakeLine(slow = false) {
  const hears = new Map<string, (...said: never[]) => void>();
  const sent: RoomMessage[] = [];
  let done: (() => void) | undefined;
  const line = { closed: false, cut: false, pings: 0 };
  const socket: LiveSocket = {
    send(text, out) {
      sent.push(JSON.parse(text) as RoomMessage);
      if (slow) done = out;
      else out();
    },
    ping: () => {
      line.pings += 1;
    },
    close: () => {
      line.closed = true;
    },
    terminate: () => {
      line.cut = true;
    },
    on: (event: string, hear: (...said: never[]) => void) => {
      hears.set(event, hear);
    },
  };
  return {
    line,
    socket,
    sent,
    of: <T extends RoomMessage['type']>(type: T) =>
      sent.filter((message): message is Extract<RoomMessage, { type: T }> => message.type === type),
    say(message: unknown) {
      const hear = hears.get('message') as (data: Buffer, isBinary: boolean) => void;
      hear(Buffer.from(typeof message === 'string' ? message : JSON.stringify(message)), false);
    },
    answerPing: () => (hears.get('pong') as () => void)(),
    leave: () => (hears.get('close') as () => void)(),
    /** Lets everything out, one message after the other. */
    flush() {
      while (done !== undefined) {
        const out = done;
        done = undefined;
        out();
      }
    },
  };
}

function openRoom() {
  const clock = fakeClock(1_000_000);
  const fake = fakeDraft();
  const guest = (id: string, name: string, tone: number) => ({
    id,
    name,
    called: name,
    tone,
    seat: {},
  });
  const guests = [guest('anna', 'Anna', 1), guest('piotr', 'Piotr', 2), guest('ola', 'Ola', 3)];
  const room: Room = createRoom({
    draft: fake.draft,
    show: SHOW,
    host: 'Nina',
    now: clock.now,
    guests: () => guests,
    changed: () => room.tellPeople(),
    safely: (run) => run(),
  });
  const enter = (who: string, slow = false) => {
    const line = fakeLine(slow);
    room.enter(who, line.socket);
    return line;
  };
  return { room, clock, enter, ...fake };
}

const pointer = (x: number) => ({ type: 'pointer', at: { on: 'board', x, y: 0 } });
const show = (over: Partial<Show>): HostMessage => ({ type: 'show', show: { ...SHOW, ...over } });

const scroll = (ratio: number): HostMessage => ({ type: 'scroll', at: { ratio } });

test("guests hear the host's scroll, one who comes later too, and the host's pages do not", () => {
  const { enter } = openRoom();
  const anna = enter('anna');
  const host = enter(HOST);
  const second = enter(HOST);
  host.say(scroll(0.5));
  assert.deepEqual(anna.of('scroll'), [scroll(0.5)]);
  const piotr = enter('piotr');
  assert.deepEqual(
    piotr.sent.map(({ type }) => type),
    ['hello', 'people', 'shown', 'comments', 'scroll'],
  );
  assert.deepEqual(piotr.of('scroll'), [scroll(0.5)]);
  assert.deepEqual(second.of('scroll'), []);
  assert.deepEqual(enter(HOST).of('scroll'), []);
});

test("the host's last scroll stays after another version and after the host left", () => {
  const { enter } = openRoom();
  const host = enter(HOST);
  host.say(scroll(0.5));
  host.say(show({ version: 2 }));
  host.leave();
  assert.deepEqual(enter('anna').of('scroll'), [scroll(0.5)]);
});

test("every one of the host's scrolls counts, so the last one arrives", () => {
  const { enter } = openRoom();
  const anna = enter('anna');
  const host = enter(HOST);
  for (let time = 1; time <= 40; time += 1) host.say(scroll(time / 40));
  assert.equal(anna.of('scroll').length, 40);
  assert.deepEqual(anna.of('scroll').at(-1), scroll(1));
});

test('a connection that opens hears the whole present state, in its order', () => {
  const { enter } = openRoom();
  enter('anna').say(pointer(7));
  const piotr = enter('piotr');
  assert.deepEqual(
    piotr.sent.map(({ type }) => type),
    ['hello', 'people', 'shown', 'comments', 'pointer'],
  );
  assert.deepEqual(piotr.sent[0], { type: 'hello', you: 'piotr' });
  assert.deepEqual(piotr.of('people')[0]?.people, [
    { id: HOST, name: 'Nina', tone: 0, state: 'away' },
    { id: 'anna', name: 'Anna', tone: 1, state: 'here' },
    { id: 'piotr', name: 'Piotr', tone: 2, state: 'here' },
    { id: 'ola', name: 'Ola', tone: 3, state: 'away' },
  ]);
  assert.deepEqual(piotr.of('shown')[0], {
    type: 'shown',
    shown: { ...SHOW, stateLabel: 'State default', build: 0 },
    things: [{ name: 'Card3', box: 300, card: 1280, x: 10, y: 20 }],
    links: ['sections/Hero:section/Link'],
  });
});

test('a slow guest gets the newest', () => {
  const { room, clock, enter } = openRoom();
  const slow = enter('ola', true);
  const anna = enter('anna');
  const piotr = enter('piotr');
  for (let time = 0; time < 1_000; time += 1) {
    clock.advance(50);
    anna.say(pointer(time));
    piotr.say(pointer(-time));
  }
  const host = enter(HOST);
  for (const state of ['a', 'b', 'c', 'd', 'e']) host.say(show({ state }));
  assert.equal(slow.sent.length, 1, 'one message is on its way');
  slow.flush();
  assert.deepEqual(slow.sent.map(({ type }) => type).sort(), [
    'comments',
    'hello',
    'people',
    'pointer',
    'pointer',
    'shown',
  ]);
  assert.equal(slow.of('shown')[0]?.shown.state, 'e');
  const places = slow.of('pointer').map(({ who, at }) => [who, at]);
  assert.deepEqual(places, [
    ['anna', { on: 'board', x: 999, y: 0 }],
    ['piotr', { on: 'board', x: -999, y: 0 }],
  ]);
  room.close();
});

test('a person may say 25 pointers and 5 other messages a second, over all connections', () => {
  const { clock, enter } = openRoom();
  const anna = enter('anna');
  const second = enter('anna');
  const piotr = enter('piotr');
  const select = { type: 'select', element: null };
  const burst = (): void => {
    // Over each kind's limit, and under the one on all messages, which would end the line.
    for (let time = 0; time < 40; time += 1) {
      for (const line of [anna, second]) {
        line.say(pointer(time));
        line.say(select);
      }
    }
  };
  burst();
  assert.equal(piotr.of('pointer').length, 25);
  assert.equal(piotr.of('select').length, 5);
  clock.advance(1_000);
  burst();
  assert.equal(piotr.of('pointer').length, 50);
  assert.equal(piotr.of('select').length, 10);
  piotr.say(pointer(1));
  assert.equal(piotr.of('pointer').length, 50, 'nobody hears their own');
});

test('a person has five acts on comments in five seconds, over all connections', () => {
  const { clock, enter, acts } = openRoom();
  const anna = enter('anna');
  const second = enter('anna');
  const add = { type: 'comment', act: { act: 'add', text: 'x', element: null } };
  const burst = (): void => {
    for (let time = 0; time < 5; time += 1) {
      anna.say(add);
      second.say(add);
    }
  };
  burst();
  assert.equal(acts.length, 5);
  clock.advance(4_999);
  burst();
  assert.equal(acts.length, 5);
  clock.advance(1);
  burst();
  assert.equal(acts.length, 10);
});

test('the 201st message within a second ends its line, and a new one is heard a second later', () => {
  const { room, clock, enter } = openRoom();
  const anna = enter('anna');
  const piotr = enter('piotr');
  for (let time = 0; time < 200; time += 1) anna.say(pointer(time));
  assert.equal(anna.line.cut, false);
  anna.say(pointer(200));
  assert.equal(anna.line.cut, true);
  assert.equal(room.count('anna'), 0);
  clock.advance(1_000);
  const again = enter('anna');
  again.say(pointer(7));
  assert.equal(again.line.cut, false);
  assert.deepEqual(piotr.of('pointer').at(-1)?.at, { on: 'board', x: 7, y: 0 });
});

test('the 21st entry within ten seconds is cut and hears nothing', () => {
  const { room, enter } = openRoom();
  const first = Array.from({ length: 20 }, () => enter('anna'));
  const over = enter('anna');
  assert.ok(first.every(({ line, sent }) => !line.cut && sent.length > 0));
  assert.equal(over.line.cut, true);
  assert.deepEqual(over.sent, []);
  assert.equal(room.count('anna'), 20);
});

test('a change of one comment tells that one alone, to guests, from one reading', () => {
  const { room, enter, comments, reads } = openRoom();
  comments.add('c1').add('c2');
  const anna = enter('anna');
  const piotr = enter('piotr');
  const host = enter(HOST);
  const read = reads.length;
  room.tellComment('c1');
  assert.equal(reads.length, read + 1);
  for (const [line, mine] of [
    [anna, true],
    [piotr, false],
  ] as const) {
    const [told] = line.of('comment');
    assert.deepEqual([told?.id, told?.comment?.id, told?.comment?.mine], ['c1', 'c1', mine]);
    assert.equal(line.of('comments').length, 1, 'the list was told as it opened, not again');
  }
  comments.delete('c1');
  room.tellComment('c1');
  assert.deepEqual(anna.of('comment').at(-1), { type: 'comment', id: 'c1', comment: null });
  assert.deepEqual(
    host.sent.filter(({ type }) => type === 'comment' || type === 'comments'),
    [],
  );
});

test('a list that waits for a slow line leaves no older comment behind it', () => {
  const { room, enter, comments } = openRoom();
  comments.add('c1');
  const slow = enter('ola', true);
  room.tellComment('c1');
  comments.delete('c1');
  room.build(3);
  slow.flush();
  assert.deepEqual(slow.of('comment'), []);
  assert.deepEqual(slow.of('comments').at(-1)?.comments, []);
});

test('a tap is told and not kept, and a pointer goes with its person', () => {
  const { enter } = openRoom();
  const anna = enter('anna');
  const second = enter('anna');
  const piotr = enter('piotr');
  anna.say({ ...pointer(1), tap: true });
  assert.equal(piotr.of('pointer')[0]?.tap, true);
  assert.equal(enter('ola').of('pointer').length, 0);
  anna.say(pointer(2));
  anna.leave();
  assert.equal(piotr.of('pointer').at(-1)?.at?.x, 2, 'the other tab is still there');
  second.leave();
  assert.equal(piotr.of('pointer').at(-1)?.at, null);
  assert.equal(enter('ola').of('pointer').length, 0);
});

test('a pointer on a thing needs a thing of the shown version', () => {
  const { enter } = openRoom();
  const anna = enter('anna');
  const piotr = enter('piotr');
  anna.say({ type: 'pointer', at: { on: 'thing', name: 'Card2', x: 1, y: 1 } });
  assert.equal(piotr.of('pointer').length, 0);
  anna.say({ type: 'pointer', at: { on: 'thing', name: 'Card3', x: 1, y: 1 } });
  assert.equal(piotr.of('pointer').length, 1);
});

test('the third message that is not understood closes the connection', () => {
  const { room, enter } = openRoom();
  const anna = enter('anna');
  anna.say('{');
  anna.say({ type: 'pointer', at: null, draft: 'other' });
  assert.equal(anna.line.closed, false);
  anna.say({ type: 'edit' });
  assert.equal(anna.line.closed, true);
  assert.equal(room.count('anna'), 0);
  const piotr = enter('piotr');
  anna.say(pointer(1));
  assert.equal(piotr.of('pointer').length, 0, 'what it says on its way out is not heard');
});

test('a copy number that a frame does not take is a message that is not understood', () => {
  const { enter } = openRoom();
  const anna = enter('anna');
  const select = (item: number) => ({
    type: 'select',
    element: { id: 'sections/Hero:section/Link', item },
  });
  for (let time = 0; time < 3; time += 1) anna.say(select(MAX_LIST_PLACE));
  assert.equal(anna.line.closed, false);
  for (let time = 0; time < 3; time += 1) anna.say(select(MAX_LIST_PLACE + 1));
  assert.equal(anna.line.closed, true);
});

test('a build is told of the shown version, and counted of every version', () => {
  const { room, enter } = openRoom();
  const anna = enter('anna');
  const last = () => anna.of('shown').at(-1)?.shown;
  const host = enter(HOST);
  room.build(3, 'js/a.js');
  assert.equal(last()?.build, 1);
  assert.equal(last()?.script, 'js/a.js');
  const told = anna.of('shown').length;
  room.build(2, 'js/b.js');
  room.things(2);
  assert.equal(anna.of('shown').length, told, 'another version is not told of');
  host.say(show({ state: 'empty' }));
  assert.equal(last()?.build, 1, 'the same page, so nothing to load');
  assert.equal(last()?.script, 'js/a.js');

  host.say(show({ version: 2 }));
  assert.equal(last()?.build, 2);
  assert.equal(last()?.script, undefined, "the script was another version's");
  room.build(3);
  host.say(show({ version: 3 }));
  assert.equal(last()?.build, 3, 'a page that was away meanwhile takes the build it missed');
});

test('a version that is not built yet comes through once it is', () => {
  const { room, enter, built } = openRoom();
  const anna = enter('anna');
  const host = enter(HOST);
  const told = anna.of('shown').length;
  host.say(show({ version: 4 }));
  assert.equal(anna.of('shown').length, told, 'guests keep the last good page');
  room.build(3);
  assert.equal(room.shown().version, 3);
  built.add(4);
  room.build(4, 'js/four.js');
  assert.equal(room.shown().version, 4);
  assert.equal(room.shown().script, 'js/four.js');
  assert.deepEqual(anna.of('shown').at(-1)?.things[0]?.name, 'Card4');
});

test('a page that answers pings is here however long it says nothing', () => {
  const { room, clock, enter } = openRoom();
  const anna = enter('anna');
  const piotr = enter('piotr');
  for (let time = 0; time < 4; time += 1) {
    clock.advance(15_000);
    room.ping();
    anna.answerPing();
    room.look();
  }
  assert.equal(anna.line.pings, 4);
  assert.equal(room.count('anna'), 1);
  assert.equal(piotr.line.cut, true);
  assert.equal(anna.of('people').at(-1)?.people[2]?.state, 'away');
});
