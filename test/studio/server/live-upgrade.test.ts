import assert from 'node:assert/strict';
import { connect } from 'node:net';
import { test } from 'node:test';
import { openLive } from '../../helpers/studio/live-client.ts';
import { NAME, sharingStudio } from '../../helpers/studio/sharing.ts';
import { call } from '../../helpers/studio/studio.ts';

const LIVE = '/api/v1/share/live';

test("the host's page joins the room; whoever else asks gets a 404", async () => {
  const { studio, person, start } = await sharingStudio();
  const own = { host: `127.0.0.1:${studio.port}`, ...person };
  const statusOf = async (path: string, headers: Record<string, string>): Promise<number> => {
    const answer = await openLive(studio.port, path, headers);
    if ('status' in answer) return answer.status;
    answer.end();
    return 101;
  };
  try {
    assert.equal(await statusOf(LIVE, own), 404, 'nothing is shared');
    await start();
    const host = await openLive(studio.port, LIVE, own);
    assert.ok('say' in host);
    const hello = await host.next((message) => message.type === 'hello');
    assert.equal(hello.you, 'host');

    const { cookie, ...noCookie } = own;
    const { origin, ...noOrigin } = own;
    const strangers: [string, string, Record<string, string>][] = [
      ['no cookie', LIVE, noCookie],
      ['the token', LIVE, { ...noCookie, authorization: `Bearer ${studio.token}` }],
      ['another cookie', LIVE, { ...own, cookie: `kitvas_${studio.port}=x` }],
      ['no origin', LIVE, noOrigin],
      ['another site', LIVE, { ...own, origin: 'http://evil.example' }],
      ['a sandbox', LIVE, { ...own, origin: 'null' }],
      ['the name of the tunnel', LIVE, { ...own, host: NAME, origin: `https://${NAME}` }],
      ['another address', '/api/v1/events', own],
      ['a page', '/', own],
    ];
    for (const [who, path, headers] of strangers) {
      assert.equal(await statusOf(path, headers), 404, who);
    }
    assert.ok(cookie && origin);
    host.end();
  } finally {
    await studio.close();
  }
});

test('a refused upgrade cut short leaves the studio up', async () => {
  const { studio, person } = await sharingStudio();
  try {
    for (let turn = 0; turn < 20; turn += 1) {
      await new Promise<void>((resolve) => {
        const socket = connect(studio.port, '127.0.0.1', () => {
          socket.write(
            'GET / HTTP/1.1\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\nmore',
            () => socket.resetAndDestroy(),
          );
        });
        socket.on('error', () => undefined);
        socket.on('close', () => resolve());
      });
    }
    const headers = { cookie: person.cookie };
    assert.equal((await call(studio.port, { path: '/', headers })).status, 200);
  } finally {
    await studio.close();
  }
});

test("the studio still refuses the tunnel's name on both its servers", async () => {
  const { studio, person, start } = await sharingStudio();
  try {
    await start();
    const headers = { host: NAME, origin: `https://${NAME}`, cookie: person.cookie };
    for (const path of ['/', '/api/v1/share', '/api/v1/drafts']) {
      assert.equal((await call(studio.port, { path, headers })).status, 403, path);
    }
    const file = '/f/key/shop/v1/html/index.html';
    assert.equal((await call(studio.framePort, { path: file, headers })).status, 403);
  } finally {
    await studio.close();
  }
});
