// Every address of the studio's tables and of the door itself, asked by those it is not for. A studio
// route added later is held to it too, though the door knows none of them.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiRoutes } from '../../../src/studio/api/routes.ts';
import { openDoor } from '../../../src/studio/door/door.ts';
import { assetRoutes } from '../../../src/studio/pages/asset-routes.ts';
import { pageRoutes } from '../../../src/studio/pages/routes.ts';
import { newFrameKey, newToken } from '../../../src/studio/security/token.ts';
import { builtinKits } from '../../helpers/kit/kits.ts';
import { apiDeps } from '../../helpers/studio/api.ts';
import { type Answer, call, fakeAssets, raw, rawCall } from '../../helpers/studio/studio.ts';
import { t } from '../../helpers/translate.ts';
import {
  fakeDraft,
  fileAt,
  NAME,
  ORIGIN,
  openTestDoor,
  SHOW,
  secretOf,
  sit,
} from './door-setup.ts';

const BARE = new Set(['date', 'connection', 'keep-alive', 'content-length', 'cache-control']);
const METHODS = ['GET', 'POST', 'PUT', 'DELETE', 'HEAD'];

function isBare(answer: Answer, what: string): void {
  assert.equal(answer.status, 404, what);
  assert.equal(answer.text, '', what);
  for (const name of Object.keys(answer.headers)) assert.ok(BARE.has(name), `${what}: ${name}`);
}

/** The same address as a careless server would still read it. */
const disguised = (path: string): string[] => [
  path === '/' ? '/%2f' : `/%${path.charCodeAt(1).toString(16)}${path.slice(2)}`,
  `/${path}`,
  `/.${path}`,
  `/x/..${path}`,
  `/\\${path.slice(1)}`,
];

function studioAddresses(): string[] {
  const deps = apiDeps();
  const routes = [
    ...apiRoutes(deps),
    ...pageRoutes({
      drafts: deps.drafts,
      kits: builtinKits(),
      t,
      skin: '',
      frame: { port: 5001, key: 'k3y' },
      version: '1.10.0',
      projectKit: () => 'kitvas-ui',
    }),
    ...assetRoutes(fakeAssets),
  ];
  assert.ok(routes.length > 50, 'the whole tables');
  return [...new Set(routes.map(({ path }) => path.replaceAll(/\{\w+\}/g, 'shop')))];
}

/** Asks for each address in each way; `theirs` are the plain GETs that person does get. */
async function askAll(
  port: number,
  who: string,
  cookie: string | undefined,
  addresses: string[],
  theirs: string[] = [],
): Promise<void> {
  const lines = [`Host: ${NAME}`, ...(cookie === undefined ? [] : [`Cookie: ${cookie}`])];
  for (const address of addresses) {
    const asks = [address, ...disguised(address)].flatMap((path) => [
      ...METHODS.filter((method) => method !== 'GET' || !theirs.includes(path)).map((method) => ({
        what: `${who}: ${method} ${path}`,
        text: raw([`${method} ${path} HTTP/1.1`, ...lines, 'Connection: close']),
      })),
      {
        what: `${who}: upgrade ${path}`,
        text: raw([
          `GET ${path} HTTP/1.1`,
          ...lines,
          // A guest's own upgrade is right in all but the address, except for `/live` itself.
          ...(path === '/live' ? [] : [`Origin: ${ORIGIN}`]),
          'Connection: Upgrade',
          'Upgrade: websocket',
          'Sec-WebSocket-Version: 13',
          'Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==',
        ]),
      },
    ]);
    const answers = await Promise.all(asks.map(({ text }) => rawCall(port, text)));
    answers.forEach((answer, at) => {
      isBare(answer, asks[at]?.what ?? '');
    });
  }
}

const own = (secret: string, key: string): string[] => [
  '/',
  '/live',
  '/join',
  `/j/${secret}`,
  '/assets/guest.js',
  '/assets/fonts/one.woff2',
  fileAt(key, 'draft/v3/html/index.html'),
  fileAt(key, 'draft/v3/css/index.css'),
];

test('a stranger, a guest and a guest whose access ended get a bare 404 for all that is not theirs', {
  timeout: 120_000,
}, async () => {
  const shared = await openTestDoor();
  const { door, invite } = shared;
  try {
    const studio = studioAddresses().filter((path) => path !== '/');
    const annas = invite();
    const anna = await sit(shared, annas);
    const left = invite('Piotr');
    const piotr = await sit(shared, left);
    door.guests.end(left.id);

    await askAll(door.port, 'stranger', undefined, [...studio, ...own(newToken(), newFrameKey())]);
    const annasOwn = own(secretOf(annas), anna.key);
    const theirs = annasOwn.filter((path) => path !== '/live' && path !== '/join');
    await askAll(door.port, 'guest', anna.cookie, [...studio, ...annasOwn], theirs);
    await askAll(door.port, 'ended', piotr.cookie, [...studio, ...own(secretOf(left), piotr.key)]);
  } finally {
    await door.close();
  }
});

test("only the tunnel's whole name is heard", async () => {
  const shared = await openTestDoor();
  const { door, invite } = shared;
  try {
    const path = new URL(invite().link).pathname;
    const ask = (version: string, ...hosts: string[]): Promise<Answer> =>
      rawCall(
        door.port,
        raw([
          `GET ${path} HTTP/${version}`,
          ...hosts.map((host) => `Host: ${host}`),
          'Connection: close',
        ]),
      );
    assert.equal((await ask('1.1', NAME)).status, 200);
    const others = [`127.0.0.1:${door.port}`, 'localhost', `x${NAME}`, `${NAME}.evil.com`, ''];
    for (const host of [...others, `${NAME}:443`, NAME.toUpperCase()]) {
      isBare(await ask('1.1', host), `Host: ${host}`);
    }
    isBare(await ask('1.1', NAME, NAME), 'two Host lines');
    isBare(await ask('1.1', NAME, 'evil.example'), 'two Host lines');
    isBare(await ask('1.0'), 'no Host');
    // Node itself refuses HTTP/1.1 without one, before the door hears of it.
    const refused = await ask('1.1');
    assert.equal(refused.status, 400);
    assert.doesNotMatch(refused.text, /[a-z]/i);
  } finally {
    await door.close();
  }
});

test('a request node cannot read gets the same bare 404', async () => {
  const { door } = await openTestDoor();
  try {
    const host = `Host: ${NAME}`;
    const unread = {
      'headers of 20,000 characters': ['GET / HTTP/1.1', host, `X-Long: ${'x'.repeat(20_000)}`],
      'an unknown version': ['GET / HTTP/9.9', host],
      'a line that is no request': ['hello'],
      'two different lengths': [
        'POST /join HTTP/1.1',
        host,
        'Content-Length: 1',
        'Content-Length: 2',
      ],
    };
    for (const [what, lines] of Object.entries(unread)) {
      isBare(await rawCall(door.port, raw(lines)), what);
    }
  } finally {
    await door.close();
  }
});

test('before it is named, and after its end, nobody is let in', async () => {
  const door = await openDoor({
    draft: fakeDraft().draft,
    show: SHOW,
    host: 'Nina',
    now: () => 0,
    log: () => undefined,
  });
  const path = new URL(door.guests.add('Anna').link).pathname;
  const ask = (): Promise<Answer> => call(door.port, { path, headers: { host: NAME } });
  isBare(await ask(), 'not named yet');
  door.named(NAME);
  assert.equal((await ask()).status, 200);
  await door.close();
  await assert.rejects(ask());
});

test('a repeated Origin or Cookie is refused', async () => {
  const shared = await openTestDoor();
  try {
    const { cookie } = await sit(shared, shared.invite());
    const ask = (...lines: string[]): Promise<Answer> =>
      rawCall(
        shared.door.port,
        raw(['GET / HTTP/1.1', `Host: ${NAME}`, 'Connection: close', ...lines]),
      );
    assert.equal((await ask(`Cookie: ${cookie}`)).status, 200);
    isBare(await ask(`Cookie: ${cookie}`, 'Cookie: a=b'), 'two cookies');
    isBare(await ask(`Cookie: ${cookie}`, `Origin: ${ORIGIN}`, 'Origin: null'), 'two origins');
  } finally {
    await shared.door.close();
  }
});
