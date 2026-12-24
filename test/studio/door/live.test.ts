// The live connection through the door's real server: who counts as here, and what a guest's messages
// can do, which is nothing to the draft.

import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { test } from 'node:test';
import { MAX_COMMENT_TEXT } from '../../../src/shared/values/share.ts';
import { listenLoopback } from '../../../src/studio/http/listen.ts';
import { HOSTILE } from '../../helpers/hostile-texts.ts';
import { openLive } from '../../helpers/studio/live-client.ts';
import { raw } from '../../helpers/studio/studio.ts';
import { until } from '../../helpers/wait.ts';
import { live, openTestDoor, SHOW, sit } from './door-setup.ts';

test('two tabs are one person', async () => {
  const shared = await openTestDoor();
  const { door } = shared;
  try {
    const { id, cookie } = await sit(shared, shared.invite());
    const states = (): string[] => door.guests.list().map(({ state }) => state);
    assert.deepEqual(states(), ['away'], 'joined, and not connected yet');
    const first = await live(door, cookie);
    const second = await live(door, cookie);
    const people = second.heard.find(({ type }) => type === 'people')?.people;
    assert.deepEqual(people, [
      { id: 'host', name: 'Nina', tone: 0, state: 'away' },
      { id, name: 'Anna', tone: 1, state: 'here' },
    ]);
    first.end();
    // The second tab hears of the first one's end, and the person is still here.
    const heard = second.heard.length;
    await until(() => second.heard.length > heard);
    assert.deepEqual(states(), ['here']);
    second.end();
    await until(() => states()[0] === 'away');
    // A woken page gets the whole present state again.
    const woken = await live(door, cookie);
    assert.deepEqual(
      woken.heard.map(({ type }) => type),
      ['hello', 'people', 'shown', 'comments'],
    );
    woken.end();
  } finally {
    await door.close();
  }
});

test('silence is away after 30 s', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const shared = await openTestDoor();
  const { door, clock } = shared;
  try {
    const { cookie } = await sit(shared, shared.invite());
    const client = await live(door, cookie);
    const heard: (string | undefined)[] = [];
    door.guests.onChange(() => heard.push(door.guests.list()[0]?.state));
    clock.advance(29_999);
    t.mock.timers.tick(5_000);
    assert.equal(door.guests.list()[0]?.state, 'here');
    clock.advance(1);
    t.mock.timers.tick(5_000);
    assert.equal(door.guests.list()[0]?.state, 'away');
    assert.deepEqual(heard, ['away']);
    await client.closed;
  } finally {
    await door.close();
  }
});

/** Messages of the right shape that a guest may say, and what each of them does to the comments. */
const element = 'sections/Hero:section/Link';
const COMMENTS = [
  { act: 'add', text: 'too tight', element: { id: element, item: 2 } },
  { act: 'add', text: 'nice', element: null },
  { act: 'reply', id: 'c1', text: 'agreed' },
  { act: 'thumb', id: 'c1', on: true },
  { act: 'remove', id: 'c1' },
  { act: 'remove', id: 'c1', reply: 'r1' },
];

test('no guest message writes', async () => {
  const shared = await openTestDoor();
  const { door, clock, acts } = shared;
  try {
    const { id, cookie } = await sit(shared, shared.invite());
    let client = await live(door, cookie);
    client.say({ type: 'pointer', at: { on: 'card', width: 390, x: 1, y: 2 } });
    client.say({ type: 'pointer', at: null });
    client.say({ type: 'select', element: { id: element, item: 2 } });
    client.say({ type: 'select', element: null });
    for (const [at, act] of COMMENTS.entries()) {
      client.say({ type: 'comment', act });
      // One a second, the most that passes for long, so none is over the limit.
      await until(() => acts.length > at);
      clock.advance(1_000);
    }
    const who = { id, name: 'Anna', tone: 1, host: false };
    assert.deepEqual(
      acts,
      COMMENTS.map((act) => ({ who, act, version: 3 })),
    );

    const good = { type: 'comment', act: { act: 'add', text: 'x', element: null } };
    const oddities: unknown[] = [
      { type: 'show', show: { ...SHOW, version: 1 } },
      { type: 'scroll', at: { ratio: 0.5 } },
      { type: 'comment', act: { act: 'done', id: 'c1', done: true } },
      { ...good, draft: 'other' },
      { type: 'comment', act: { ...good.act, by: 'host' } },
      { type: 'comment', act: { ...good.act, text: 'x'.repeat(MAX_COMMENT_TEXT + 1) } },
      { type: 'comment', act: { ...good.act, text: ' \u202e ' } },
      { type: 'comment', act: { ...good.act, element: { id: `${'a'.repeat(200)}:b` } } },
      { type: 'comment', act: { ...good.act, element } },
      { type: 'comment', act: { ...good.act, element: { id: element, item: -1 } } },
      { type: 'comment', act: { ...good.act, element: { id: element, item: 1.5 } } },
      { type: 'comment', act: { ...good.act, element: { id: element, item: 100_000_000 } } },
      { type: 'comment', act: { act: 'thumb', id: '../c1', on: true } },
      { type: 'pointer', at: { on: 'card', width: 1e9, x: 0, y: 0 } },
      { type: 'pointer', at: { on: 'board', x: 1e300, y: 0 } },
      { type: 'pointer', at: { on: 'thing', name: '__proto__', x: 0, y: 0 } },
      { type: 'select', element: { id: 'x"],*' } },
      { type: 'select', element: { id: element, item: 1.5 } },
      [good],
      null,
      'comment',
      ...Object.values(HOSTILE).flatMap((text) => [
        { type: text },
        { type: 'comment', act: { ...good.act, element: { id: text } } },
        { type: 'select', element: { id: text } },
        { type: 'pointer', at: { on: text, x: 0, y: 0 } },
        { ...good, [text]: 1 },
        text,
      ]),
    ];
    assert.ok(oddities.length > 200);
    // The third broken one closes a connection: one that closes shows that the message was refused.
    client.end();
    await until(() => door.guests.list()[0]?.state === 'away');
    for (const oddity of oddities) {
      clock.advance(1_000);
      client = await live(door, cookie);
      const { closed } = client;
      for (let time = 0; time < 3; time += 1) client.say(oddity);
      await closed;
    }
    assert.equal(acts.length, COMMENTS.length, 'none of them did anything');
    const after = await live(door, cookie);
    const shown = after.heard.find(({ type }) => type === 'shown')?.shown;
    assert.deepEqual(shown, { ...SHOW, stateLabel: 'State default', build: 0 });
    after.end();
  } finally {
    await door.close();
  }
});

test("a comment's text is cleaned where it comes in", async () => {
  const shared = await openTestDoor();
  const { door, clock, acts } = shared;
  try {
    const { cookie } = await sit(shared, shared.invite());
    const client = await live(door, cookie);
    const texts = Object.values(HOSTILE);
    for (const [at, text] of texts.entries()) {
      clock.advance(1_000);
      client.say({ type: 'comment', act: { act: 'add', text, element: null } });
      await until(() => acts.length > at);
    }
    const kept = acts.map(({ act }) => (act.act === 'add' ? act.text : ''));
    for (const text of kept) {
      assert.notEqual(text, '');
      assert.doesNotMatch(text, /(?!\n)[\p{Cc}\u202a-\u202e\u2066-\u2069\u200e\u200f\u061c]/u);
    }
    assert.equal(kept[0], texts[0], 'markup stays the text it is');
    client.end();
  } finally {
    await door.close();
  }
});

test("an edit's text is cleaned like a new one, and an empty or long one is refused", async () => {
  const shared = await openTestDoor();
  const { door, acts } = shared;
  try {
    const { cookie } = await sit(shared, shared.invite());
    const client = await live(door, cookie);
    const edit = { act: 'edit', id: 'c1', reply: 'r1' };
    client.say({ type: 'comment', act: { ...edit, text: ' a\u202Eb\r\n\r\n\r\n\r\nc ' } });
    await until(() => acts.length === 1);
    assert.deepEqual(acts[0]?.act, { ...edit, text: 'ab\n\nc' });
    // The third broken one closes the connection: it closes only if each was refused.
    const { closed } = client;
    for (const text of ['', ' \u202E ', 'x'.repeat(MAX_COMMENT_TEXT + 1)]) {
      client.say({ type: 'comment', act: { ...edit, text } });
    }
    await closed;
    assert.equal(acts.length, 1);
  } finally {
    await door.close();
  }
});

test("the host's page comes in by the studio's server, and shows guests what it shows", async () => {
  const shared = await openTestDoor();
  const { door } = shared;
  // Stands in for the studio's own server, which checks the upgrade before it hands it on.
  const studio = createServer();
  studio.on('upgrade', door.host);
  const port = await listenLoopback(studio, 0);
  try {
    const { cookie } = await sit(shared, shared.invite());
    const guest = await live(door, cookie);
    const host = await openLive(port, '/any', {});
    assert.ok('heard' in host);
    await host.next(({ type, you }) => type === 'hello' && you === 'host');
    await guest.next(
      ({ type, people }) =>
        type === 'people' && JSON.stringify(people).includes('"tone":0,"state":"here"'),
    );
    host.say({ type: 'show', show: { ...SHOW, version: 2 } });
    await guest.next(({ type, shown }) => type === 'shown' && JSON.stringify(shown).includes(':2'));
    door.rename('Kasia');
    await guest.next(({ people }) => JSON.stringify(people ?? '').includes('Kasia'));
    host.end();
    guest.end();
  } finally {
    await door.close();
    studio.close();
    studio.closeAllConnections();
  }
});

test('a refused upgrade does not keep the door open', { timeout: 10_000 }, async () => {
  const { door } = await openTestDoor();
  // The other side keeps its half open: it hears the answer and never ends.
  const stranger = connect({ port: door.port, host: '127.0.0.1', allowHalfOpen: true });
  stranger.on('error', () => undefined);
  stranger.write(
    raw(['GET /live HTTP/1.1', 'Host: x', 'Connection: Upgrade', 'Upgrade: websocket']),
  );
  const [answer] = (await once(stranger, 'data')) as [Buffer];
  assert.match(answer.toString('utf8'), /^HTTP\/1\.1 404 /);
  await door.close();
  stranger.destroy();
});
