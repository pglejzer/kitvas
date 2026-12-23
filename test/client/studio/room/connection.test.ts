import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { connectRoom } from '../../../../client/studio/room/connection.ts';
import type { GuestMessage } from '../../../../src/shared/values/share.ts';

const ADDRESS = 'wss://quiet-lake.trycloudflare.com/live';

/** A page whose sockets the test opens, breaks and speaks through. */
function setup(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sockets: FakeSocket[] = [];
  class FakeSocket extends EventTarget {
    static readonly OPEN = 1;
    readyState = 0;
    readonly sent: string[] = [];
    readonly address: string;
    constructor(address: string) {
      super();
      this.address = address;
      sockets.push(this);
    }
    send(text: string): void {
      this.sent.push(text);
    }
    close(): void {
      this.readyState = 3;
      this.dispatchEvent(new Event('close'));
    }
    says(data: unknown): void {
      this.readyState = 1;
      const text = typeof data === 'string' ? data : JSON.stringify(data);
      this.dispatchEvent(new MessageEvent('message', { data: text }));
    }
  }
  const real = Object.getOwnPropertyDescriptor(globalThis, 'WebSocket');
  Object.defineProperty(globalThis, 'WebSocket', { value: FakeSocket, configurable: true });
  t.after(() => {
    if (real) Object.defineProperty(globalThis, 'WebSocket', real);
  });
  const log: string[] = [];
  const room = connectRoom<GuestMessage>(
    ADDRESS,
    (message) => log.push(message.type),
    (state) => log.push(state),
  );
  const last = (): FakeSocket => {
    const socket = sockets.at(-1);
    assert.ok(socket);
    return socket;
  };
  return { sockets, last, log, room, tick: (ms: number) => t.mock.timers.tick(ms) };
}

const HELLO = { type: 'hello', you: 'g1' };

test('after a break it tries again after 1, 2, 4 and 8 seconds, then every 10', (t) => {
  const { sockets, last, log, tick } = setup(t);
  last().says(HELLO);
  for (const wait of [1_000, 2_000, 4_000, 8_000, 10_000, 10_000]) {
    const before = sockets.length;
    last().close();
    tick(wait - 1);
    assert.equal(sockets.length, before, `no try before ${wait} ms`);
    tick(1);
    assert.equal(sockets.length, before + 1);
  }
  assert.deepEqual(log, ['open', 'hello', 'lost'], 'the break is told once');
  assert.ok(sockets.every((socket) => socket.address === ADDRESS));
});

test('a hello ends the break, and the next one starts at one second again', (t) => {
  const { sockets, last, log, tick } = setup(t);
  last().close();
  tick(1_000);
  last().close();
  tick(2_000);
  last().says(HELLO);
  last().close();
  tick(1_000);
  assert.equal(sockets.length, 4);
  assert.deepEqual(log, ['lost', 'open', 'hello', 'lost']);
});

test('what is no message of the room is dropped', (t) => {
  const { last, log } = setup(t);
  for (const data of ['{', 'null', '[]', { type: 'run' }, { type: 7 }]) last().says(data);
  assert.deepEqual(log, []);
  last().says({ type: 'people', people: [] });
  assert.deepEqual(log, ['people']);
});

test('the end of the sharing is told, and nothing connects after it', (t) => {
  const { sockets, last, log, tick } = setup(t);
  last().says({ type: 'ended', why: 'over' });
  tick(60_000);
  assert.deepEqual(log, ['ended']);
  assert.equal(sockets.length, 1);
});

test('a page that closed it hears no break and tries no more', (t) => {
  const { sockets, last, log, room, tick } = setup(t);
  last().close();
  room.close();
  tick(60_000);
  assert.deepEqual(log, ['lost']);
  assert.equal(sockets.length, 1);
});

test('a message goes out only while connected, and say answers whether it left', (t) => {
  const { last, room } = setup(t);
  assert.equal(room.say({ type: 'pointer', at: null }), false);
  assert.deepEqual(last().sent, []);
  last().says(HELLO);
  assert.equal(room.say({ type: 'pointer', at: null }), true);
  assert.deepEqual(last().sent, ['{"type":"pointer","at":null}']);
});

test("one comment that changed and the host's scroll are heard", (t) => {
  const { last, log } = setup(t);
  last().says({ type: 'comment', id: 'c1', comment: null });
  last().says({ type: 'scroll', at: { ratio: 0.5 } });
  assert.deepEqual(log, ['comment', 'scroll']);
});
