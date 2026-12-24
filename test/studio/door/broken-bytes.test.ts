// Bytes no browser sends. An error nobody hears on a socket ends the process, so the door runs in one
// of its own here and has to outlive them.

import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { connect as openSocket } from 'node:net';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import type { GuestPass } from '../../../src/shared/values/share.ts';
import { type LiveClient, openLive } from '../../helpers/studio/live-client.ts';
import { call, raw } from '../../helpers/studio/studio.ts';
import { NAME, ORIGIN, secretOf } from './door-setup.ts';

const PROCESS = fileURLToPath(new URL('./door-process.ts', import.meta.url));

/** A client's frame of `payload` with a mask of zeros. */
const frame = (first: number, ...payload: number[]): Buffer =>
  Buffer.from([first, 0x80 | payload.length, 0, 0, 0, 0, ...payload]);

const BROKEN: Record<string, (client: LiveClient) => void> = {
  'a message of 20,000 characters': (client) => client.say('x'.repeat(20_000)),
  'a frame of an unknown kind': (client) => client.raw(frame(0xff)),
  'a frame without its mask': (client) => client.raw(Buffer.from([0x81, 1, 0x61])),
  'text that is not UTF-8': (client) => client.raw(frame(0x81, 0xff, 0xfe)),
};

/** A stranger's upgrade, and bytes that are no request: the door answers each by hand. */
const ASKED = [
  raw(['GET /live HTTP/1.1', 'Host: x', 'Connection: Upgrade', 'Upgrade: websocket']),
  raw(['hello']),
];

/** A stranger who sends `bytes` and cuts the line before the answer is read. */
function cutShort(port: number, bytes: string): Promise<void> {
  return new Promise((resolve) => {
    const socket = openSocket(port, '127.0.0.1');
    socket.on('error', () => undefined);
    socket.on('close', () => resolve());
    socket.write(bytes, () => socket.resetAndDestroy());
  });
}

test('broken bytes never stop the studio', { timeout: 60_000 }, async () => {
  const child = fork(PROCESS, [], { stdio: 'inherit', execArgv: [] });
  try {
    const [told] = (await once(child, 'message')) as [{ port: number; passes: GuestPass[] }];
    const { port } = told;
    const join = async (pass: GuestPass | undefined): Promise<string> => {
      assert.ok(pass);
      const joined = await call(port, {
        method: 'POST',
        path: '/join',
        headers: { host: NAME, origin: ORIGIN, 'content-type': 'application/json' },
        body: JSON.stringify({ secret: secretOf(pass), code: pass.code, name: '' }),
      });
      assert.equal(joined.status, 204);
      return joined.headers['set-cookie']?.[0]?.split(';')[0] ?? '';
    };
    const live = async (cookie: string): Promise<LiveClient> => {
      const client = await openLive(port, '/live', { host: NAME, origin: ORIGIN, cookie });
      if ('status' in client) throw new Error(`refused with ${client.status}`);
      await client.next((message) => message.type === 'hello');
      return client;
    };

    const anna = await join(told.passes[0]);
    for (const [what, send] of Object.entries(BROKEN)) {
      const client = await live(anna);
      send(client);
      await client.closed;
      assert.equal(child.exitCode, null, what);
    }
    for (const bytes of ASKED) {
      for (let time = 0; time < 20; time += 1) await cutShort(port, bytes);
    }

    // The next guest is served by the same process.
    const next = await live(await join(told.passes[1]));
    assert.equal(child.exitCode, null);
    next.end();
  } finally {
    child.kill();
  }
});
