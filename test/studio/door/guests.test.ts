// A guest from their link to the end of their access, over the door's real server.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { CODE_LENGTH, CODE_LETTERS, CODE_TRIES } from '../../../src/shared/values/share.ts';
import { type LiveClient, openLive } from '../../helpers/studio/live-client.ts';
import {
  connect,
  fileAt,
  joinWith,
  live,
  logged,
  NAME,
  ORIGIN,
  openTestDoor,
  secretOf,
  secrets,
  sit,
  type TestDoor,
} from './door-setup.ts';

async function withDoor(run: (shared: TestDoor) => Promise<void>): Promise<void> {
  const shared = await openTestDoor();
  try {
    await run(shared);
  } finally {
    await shared.door.close();
  }
}

/** A code of the right shape that is not `code`. */
const wrong = (code: string): string => (code.startsWith('A') ? 'B' : 'A') + code.slice(1);

test('a pass is a link of 256 bits and a code of letters that are not alike', () =>
  withDoor(({ invite }) => {
    const pass = invite();
    assert.match(pass.link, new RegExp(`^https://${NAME}/j/[\\w-]{43}$`));
    assert.equal(pass.code.length, CODE_LENGTH);
    for (const letter of pass.code) assert.ok(CODE_LETTERS.includes(letter));
    return Promise.resolve();
  }));

test('a visit spends nothing', () =>
  withDoor(async (shared) => {
    const pass = shared.invite();
    for (let time = 0; time < 20; time += 1) {
      const visit = await shared.ask({ path: new URL(pass.link).pathname });
      assert.equal(visit.status, 200);
      assert.equal(visit.headers['set-cookie'], undefined);
      assert.ok(!visit.text.includes(pass.code) && !visit.text.includes(secretOf(pass)));
    }
    const joined = await joinWith(shared, { secret: secretOf(pass), code: pass.code, name: '' });
    assert.equal(joined.status, 204);
    assert.match(
      joined.headers['set-cookie']?.[0] ?? '',
      /^__Host-s=[\w-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax$/,
    );
  }));

test('five wrong codes close the link', () =>
  withDoor(async (shared) => {
    const pass = shared.invite();
    let told = 0;
    shared.door.guests.onChange(() => {
      told += 1;
    });
    const answers: number[] = [];
    // Each from a browser of its own: the tries belong to the link.
    for (let time = 0; time < CODE_TRIES; time += 1) {
      const body = { secret: secretOf(pass), code: wrong(pass.code), name: '' };
      const answer = await joinWith(shared, body, { cookie: `__Host-s=other${time}` });
      answers.push(answer.status);
    }
    assert.deepEqual(answers, [403, 403, 403, 403, 404]);
    assert.equal(told, 1);
    const right = await joinWith(shared, { secret: secretOf(pass), code: pass.code, name: '' });
    assert.equal(right.status, 404);
    assert.equal((await shared.ask({ path: new URL(pass.link).pathname })).status, 404);
    assert.deepEqual(
      shared.door.guests.list().map(({ name, tone, state }) => ({ name, tone, state })),
      [{ name: 'Anna', tone: 1, state: 'blocked' }],
    );
  }));

test('join refuses another origin, a missing origin, a form body, a fourth field, a long body', () =>
  withDoor(async (shared) => {
    const pass = shared.invite();
    const bad = { secret: secretOf(pass), code: wrong(pass.code), name: '' };
    const refused = [
      await joinWith(shared, bad, { origin: 'https://evil.example' }),
      await joinWith(shared, bad, { origin: 'null' }),
      await joinWith(shared, bad, { origin: undefined }),
      await joinWith(shared, bad, { 'content-type': 'application/x-www-form-urlencoded' }),
      await joinWith(shared, bad, { 'content-type': undefined }),
      await joinWith(shared, bad, { 'sec-fetch-site': 'cross-site' }),
      await joinWith(shared, { ...bad, tone: 0 }),
      await joinWith(shared, { secret: bad.secret, code: bad.code }),
      await joinWith(shared, { ...bad, code: 7 }),
      await joinWith(shared, { ...bad, code: 'A'.repeat(2_000) }),
      await joinWith(shared, 'not an object'),
    ];
    for (const answer of refused) assert.equal(answer.status, 404);
    // None of them was a try: four wrong ones are still told as wrong, and the right one joins.
    for (let time = 1; time < CODE_TRIES; time += 1) {
      assert.equal((await joinWith(shared, bad)).status, 403);
    }
    const own = { 'sec-fetch-site': 'same-origin' };
    const good = { secret: secretOf(pass), code: pass.code, name: '' };
    const right = await joinWith(shared, good, own);
    assert.equal(right.status, 204);
  }));

test('a spent link goes home only in its own browser', () =>
  withDoor(async (shared) => {
    const pass = shared.invite();
    const anna = await sit(shared, pass);
    const piotr = await sit(shared, shared.invite('Piotr'));
    const path = new URL(pass.link).pathname;
    const home = await shared.ask({ path, headers: { cookie: anna.cookie } });
    assert.equal(home.status, 303);
    assert.equal(home.headers.location, '/');
    assert.equal((await shared.ask({ path })).status, 404);
    assert.equal((await shared.ask({ path, headers: { cookie: piotr.cookie } })).status, 404);
    // One use: the same link and code join nobody else.
    const again = await joinWith(shared, { secret: secretOf(pass), code: pass.code, name: '' });
    assert.equal(again.status, 404);
  }));

test('a new link ends the old seat', () =>
  withDoor(async (shared) => {
    const { door } = shared;
    const old = shared.invite();
    const seat = await sit(shared, old);
    const client = await live(door, seat.cookie);
    const fresh = door.guests.renew(seat.id);
    assert.equal(fresh.id, seat.id);
    await client.next((message) => message.type === 'ended' && message.why === 'access');
    await client.closed;
    assert.deepEqual(await connect(door, seat.cookie), { status: 404 });
    assert.equal((await shared.ask({ path: '/', headers: { cookie: seat.cookie } })).status, 404);
    const file = fileAt(seat.key, 'draft/v3/js/index.js');
    assert.equal((await shared.ask({ path: file })).status, 404);
    assert.equal((await shared.ask({ path: new URL(old.link).pathname })).status, 404);
    assert.equal(door.guests.list()[0]?.state, 'waiting');
    const again = await sit(shared, fresh);
    assert.notEqual(again.cookie, seat.cookie);
    assert.notEqual(again.key, seat.key);
  }));

test('ending access is at once', () =>
  withDoor(async (shared) => {
    const { door } = shared;
    const seat = await sit(shared, shared.invite());
    const other = await sit(shared, shared.invite('Piotr'));
    const client = await live(door, seat.cookie);
    const stays = await live(door, other.cookie);
    const file = fileAt(seat.key, 'draft/v3/js/index.js');
    assert.equal((await shared.ask({ path: file })).status, 200);
    door.guests.end(seat.id);
    assert.equal((await shared.ask({ path: file })).status, 404);
    await client.next((message) => message.type === 'ended' && message.why === 'access');
    await client.closed;
    assert.deepEqual(await connect(door, seat.cookie), { status: 404 });
    // The others see who is left, and the freed colour goes to the next guest.
    await stays.next(
      (message) => message.type === 'people' && !JSON.stringify(message).includes(seat.id),
    );
    shared.invite('Ola');
    assert.deepEqual(
      door.guests.list().map(({ name, tone }) => `${name} ${tone}`),
      ['Piotr 2', 'Ola 1'],
    );
    stays.end();
  }));

test('the end of the sharing is told to everybody and closes every connection', async () => {
  const shared = await openTestDoor();
  const client = await live(shared.door, (await sit(shared, shared.invite())).cookie);
  await shared.door.close();
  await client.next((message) => message.type === 'ended' && message.why === 'over');
  await client.closed;
  assert.equal(shared.listeners.size, 0);
});

test("a key opens the shown version's four folders and nothing else", () =>
  withDoor(async (shared) => {
    const { key } = await sit(shared, shared.invite());
    const files = ['html/index.html', 'js/index.js', 'css/index.css', 'img/shop.png'];
    for (const file of files) {
      const query = '?state=default&opt-theme=dark';
      const answer = await shared.ask({ path: fileAt(key, `draft/v3/${file}${query}`) });
      assert.equal(answer.status, 200, file);
      const policy = String(answer.headers['content-security-policy']);
      assert.ok(policy.startsWith('sandbox allow-scripts;'), file);
      assert.ok(policy.includes(`script-src ${ORIGIN};`), file);
      assert.equal(answer.headers['cache-control'], 'no-store');
      assert.equal(answer.headers['x-robots-tag'], 'noindex');
      const open = answer.headers['access-control-allow-origin'];
      assert.equal(open, file.startsWith('css/') ? '*' : undefined);
      const packed = file === 'js/index.js' ? 'gzip' : undefined;
      assert.equal(answer.headers['content-encoding'], packed);
    }
    assert.equal(shared.asked.at(-1), '3 img/shop.png?state=default&opt-theme=dark');

    const before = shared.asked.length;
    const others = [
      'draft/v3/shots/card.webp',
      'draft/v3/context/brief.md',
      'draft/v3/index.html',
      'draft/v3/html',
      'draft/v3/html/',
      'draft/v3/html/../../v2/html/index.html',
      'draft/v3/html/..%2findex.html',
      'draft/v3/html//index.html',
      'draft/v3/html/.env',
      'draft/v3/js/C:/index.js',
      'draft/v2/html/index.html',
      'draft/v4/html/index.html',
      'draft/v03/html/index.html',
      'draft/3/html/index.html',
      'shop/v3/html/index.html',
      'html/index.html',
    ];
    for (const rest of others) {
      assert.equal((await shared.ask({ path: fileAt(key, rest) })).status, 404, rest);
    }
    // Refused by the address alone: the draft was not even asked.
    assert.equal(shared.asked.length, before);
    assert.equal(
      (await shared.ask({ path: fileAt(key, 'draft/v3/js/none.js') })).status,
      404,
      'a file the build does not have',
    );
  }));

test('the pages of the door run no script but their own and turn no text into markup', () =>
  withDoor(async (shared) => {
    const pass = shared.invite();
    const joinPage = await shared.ask({ path: new URL(pass.link).pathname });
    const { cookie } = await sit(shared, pass);
    const guestPage = await shared.ask({ path: '/', headers: { cookie } });
    for (const { headers, text } of [joinPage, guestPage]) {
      const { nonce } = JSON.parse(text) as { nonce: string };
      const policy = String(headers['content-security-policy']).split('; ');
      for (const rule of [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        `style-src 'nonce-${nonce}'`,
        `connect-src 'self' wss://${NAME}`,
        "frame-src 'self'",
        "frame-ancestors 'none'",
        "form-action 'none'",
        "require-trusted-types-for 'script'",
        "trusted-types 'none'",
      ]) {
        assert.ok(policy.includes(rule), rule);
      }
      assert.equal(headers['cache-control'], 'no-store');
      assert.equal(headers['referrer-policy'], 'no-referrer');
      assert.equal(headers['x-content-type-options'], 'nosniff');
      assert.equal(headers['x-robots-tag'], 'noindex');
    }
    for (const path of ['/assets/guest.js', '/assets/fonts/one.woff2']) {
      assert.equal((await shared.ask({ path, headers: { cookie } })).status, 200, path);
      assert.equal((await shared.ask({ path })).status, 404, `${path} without a session`);
    }
  }));

test('a connection needs the origin of the page, and a guest has at most four', () =>
  withDoor(async (shared) => {
    const { door } = shared;
    const { cookie } = await sit(shared, shared.invite());
    const origins: Record<string, string>[] = [
      {},
      { origin: 'https://evil.example' },
      { origin: 'null' },
    ];
    for (const origin of origins) {
      const headers = { host: NAME, cookie, ...origin };
      assert.deepEqual(await openLive(door.port, '/live', headers), { status: 404 });
    }
    const tabs: LiveClient[] = [];
    for (let tab = 0; tab < 4; tab += 1) tabs.push(await live(door, cookie));
    assert.deepEqual(await connect(door, cookie), { status: 404 });
    for (const tab of tabs) tab.end();
  }));

test('nothing secret is logged', () =>
  withDoor(async (shared) => {
    const { key } = await sit(shared, shared.invite());
    const before = logged.length;
    const broken = await shared.ask({ path: fileAt(key, 'draft/v3/js/broken.js') });
    assert.equal(broken.status, 404);
    assert.equal(broken.text, '');
    assert.equal(logged.length, before + 1);
    assert.ok(!logged.join('\n').includes('private'), 'nothing of the error itself');
  }));

after(() => {
  const lines = logged.join('\n');
  for (const secret of secrets) assert.ok(!lines.includes(secret));
});
