import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GuestPass, SharingView } from '../../../../src/shared/values/share.ts';
import { apiRoutes } from '../../../../src/studio/api/routes.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';
import { apiDeps } from '../../../helpers/studio/api.ts';
import { openEvents } from '../../../helpers/studio/events.ts';
import { NAME, SHOW, secretOf, sharingStudio, sit } from '../../../helpers/studio/sharing.ts';
import { call, shopStudio } from '../../../helpers/studio/studio.ts';
import { t } from '../../../helpers/translate.ts';

const viewOf = (text: string): SharingView => JSON.parse(text) as SharingView;
const codeOf = (text: string): string => (JSON.parse(text) as { code: string }).code;

test('the token cannot start, add or link', async () => {
  const { studio, ask, start, invite, errors } = await sharingStudio();
  try {
    const token = { authorization: `Bearer ${studio.token}` };
    const withToken = { ...token, origin: studio.url };
    const begin = { slug: 'shop', show: SHOW };
    assert.equal((await ask('POST', '', begin, withToken)).status, 401);
    assert.equal((await ask('POST', '', begin, token)).status, 403);
    assert.deepEqual(viewOf((await ask('GET')).text), { on: false });

    await start();
    const { id } = await invite();
    const writes: [string, string, unknown][] = [
      ['PUT', '/host', { name: 'Nina' }],
      ['POST', '/guests', { name: 'Piotr' }],
      ['POST', `/guests/${id}/link`, {}],
      ['DELETE', `/guests/${id}`, {}],
    ];
    for (const [method, path, body] of writes) {
      assert.equal((await ask(method, path, body, withToken)).status, 401, `${method} ${path}`);
      assert.equal((await ask(method, path, body, token)).status, 403, `${method} ${path}`);
    }
    // What `kitvas share` does: see it, and end it.
    const seen = viewOf((await ask('GET', '', undefined, token)).text);
    assert.deepEqual(seen.on && seen.guests.map((guest) => guest.name), ['Anna']);
    assert.equal((await ask('GET', '/tool', undefined, token)).status, 200);

    // The person's page may do each of them.
    for (const [method, path, body] of writes) {
      const answer = await ask(method, path, body);
      assert.ok(answer.status === 200 || answer.status === 201, `${method} ${path}`);
    }
    assert.deepEqual(JSON.parse((await ask('DELETE', '', {}, withToken)).text), { stopped: true });
    assert.deepEqual(JSON.parse((await ask('DELETE', '', {}, withToken)).text), { stopped: false });
    assert.deepEqual(errors, []);
  } finally {
    await studio.close();
  }
});

test("no answer but the click's holds a link or a code", async () => {
  const { studio, store, person, ask, invite, tunnel, logs } = await sharingStudio();
  const events = await openEvents(studio.port, person);
  const said: string[] = [];
  const keep = async (method: string, path: string, body: unknown = {}): Promise<void> => {
    said.push((await ask(method, path, body)).text);
  };
  const secrets: string[] = [];
  const know = (pass: GuestPass): void => {
    secrets.push(secretOf(pass), pass.code);
  };
  try {
    said.push((await ask('POST', '', { slug: 'shop', show: SHOW })).text);
    const anna = await invite();
    know(anna);
    const { cookie, key } = await sit(tunnel.seen.port, anna);
    secrets.push(cookie.replace('__Host-s=', ''), key);
    const piotr = await invite('Piotr');
    know(piotr);
    know(JSON.parse((await ask('POST', `/guests/${piotr.id}/link`)).text) as GuestPass);
    await keep('PUT', '/host', { name: 'Nina' });
    await keep('POST', '', { slug: 'shop', show: SHOW });
    for (const { method, path, id } of apiRoutes(apiDeps({ drafts: store }))) {
      if (method !== 'GET' || id === 'streamEvents') continue;
      const address = path.replace('{number}', '1').replaceAll(/\{\w+\}/g, 'shop');
      said.push((await call(studio.port, { path: address, headers: person })).text);
    }
    await keep('DELETE', `/guests/${anna.id}`);
    await keep('DELETE', '');
  } finally {
    await studio.close();
  }
  const heard = await events.text();
  assert.match(heard, /event: sharing/);
  assert.ok(logs.includes(t('studio.log.share.on')), 'the log says that a sharing started');
  const all = [...said, heard, ...logs].join('\n');
  assert.equal(secrets.length, 8);
  for (const secret of secrets) {
    assert.ok(secret.length >= 6);
    assert.ok(!all.includes(secret), secret);
  }
  assert.ok(!all.includes(NAME), 'nor the name of the tunnel');
});

test('a page loaded again keeps the sharing', async () => {
  const { studio, ask, start, invite, tunnel } = await sharingStudio();
  try {
    await start();
    const pass = await invite();
    const { cookie } = await sit(tunnel.seen.port, pass);
    const again = (await ask('GET')).text;
    const view = viewOf(again);
    assert.ok(view.on);
    assert.deepEqual(
      view.guests.map(({ id, name, tone }) => ({ id, name, tone })),
      [{ id: pass.id, name: 'Anna', tone: 1 }],
    );
    assert.deepEqual(Object.keys(view.guests[0] ?? {}).sort(), ['id', 'name', 'state', 'tone']);

    const next = JSON.parse((await ask('POST', `/guests/${pass.id}/link`)).text) as GuestPass;
    assert.equal(next.id, pass.id);
    const open = async (path: string, headers: Record<string, string> = {}): Promise<number> =>
      (await call(tunnel.seen.port, { path, headers: { host: NAME, ...headers } })).status;
    assert.equal(await open(`/j/${secretOf(pass)}`, { cookie }), 404);
    assert.equal(await open('/', { cookie }), 404, 'the old seat is dead too');
    assert.equal(await open(`/j/${secretOf(next)}`), 200);
  } finally {
    await studio.close();
  }
});

test('a name is cleaned where it comes in, and an empty or long one is refused', async () => {
  const { studio, ask, start, invite, errors } = await sharingStudio();
  try {
    await start();
    assert.equal((await ask('PUT', '/host', { name: '  Ni\u202Ena\u0000 \n K. ' })).status, 200);
    const renamed = viewOf((await ask('GET')).text);
    assert.equal(renamed.on && renamed.host, 'NinaK');
    for (const name of ['', ' \u200E ', '42!', 'a'.repeat(21)]) {
      for (const [method, path] of [
        ['PUT', '/host'],
        ['POST', '/guests'],
      ] as const) {
        const refusal = await ask(method, path, { name });
        assert.equal(refusal.status, 422, `${method} ${path} ${name.length}`);
        assert.equal(codeOf(refusal.text), 'BODY_INVALID');
      }
    }
    for (const [what, text] of Object.entries(HOSTILE)) {
      // The last letter keeps a name of punctuation alone from being empty.
      const { id } = await invite(`${text.slice(0, 19)}x`);
      const view = viewOf((await ask('GET')).text);
      const name = view.on ? (view.guests[0]?.name ?? '') : '';
      assert.doesNotMatch(name, /[\p{Cc}\u202a-\u202e\u2066-\u2069]/u, what);
      await ask('DELETE', `/guests/${id}`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await studio.close();
  }
});

test('a studio that shares holds the idle stop off, and lets go when the sharing ends', async () => {
  let stops = 0;
  const shutdown = () => {
    stops += 1;
  };
  const { studio, ask, start, clock } = await sharingStudio({ shutdown }, 1);
  const settle = async (): Promise<void> => {
    for (let turn = 0; turn < 3; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  };
  try {
    await start();
    await settle();
    clock.advance(5 * 60_000);
    assert.equal(stops, 0);
    await ask('DELETE');
    await settle();
    clock.advance(60_000);
    assert.equal(stops, 1);
  } finally {
    await studio.close();
  }
});

test("a deleted draft ends its sharing through the studio's own event", async () => {
  const { studio, ask, start, person } = await sharingStudio();
  try {
    await start();
    const events = await openEvents(studio.port, person);
    const deleted = await call(studio.port, {
      method: 'DELETE',
      path: '/api/v1/drafts/shop',
      headers: { ...person, 'content-type': 'application/json' },
      body: '{}',
    });
    assert.equal(deleted.status, 200);
    assert.equal((await events.next()).event, 'drafts');
    const ended = await events.next();
    assert.equal(ended.event, 'sharing');
    assert.deepEqual(viewOf(ended.data), { on: false });
    assert.deepEqual(viewOf((await ask('GET')).text), { on: false });
    events.close();
  } finally {
    await studio.close();
  }
});

test('without a tunnel nothing is shared', async () => {
  const { studio } = await shopStudio();
  try {
    const headers = { authorization: `Bearer ${studio.token}` };
    const tool = await call(studio.port, { path: '/api/v1/share/tool', headers });
    assert.equal(tool.status, 409);
    assert.equal(codeOf(tool.text), 'SHARE_TOOL_MISSING');
  } finally {
    await studio.close();
  }
});
