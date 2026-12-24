// What a guest calls themself, at the door and in the room: the name the room says, never the one
// the host's own list keeps.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LiveClient } from '../../helpers/studio/live-client.ts';
import { until } from '../../helpers/wait.ts';
import {
  connect,
  joinWith,
  live,
  openTestDoor,
  secretOf,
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

/** The names in the newest list of people a connection heard. */
function namesOf(client: LiveClient): string[] {
  const list = client.heard.findLast(({ type }) => type === 'people')?.people;
  return (list as { name: string }[] | undefined)?.map(({ name }) => name) ?? [];
}

const given = (shared: TestDoor): string[] => shared.door.guests.list().map(({ name }) => name);

test('a guest joins under a name of their own, and the host keeps the given one', () =>
  withDoor(async (shared) => {
    const pass = shared.invite('Anna');
    const { id, cookie } = await sit(shared, pass, ' Ba sia 2 ');
    const client = await live(shared.door, cookie);
    assert.deepEqual(namesOf(client), ['Nina', 'Basia']);
    assert.deepEqual(given(shared), ['Anna']);
    const page = await shared.ask({ path: '/', headers: { cookie } });
    assert.equal((JSON.parse(page.text) as { name: string }).name, 'Basia');
    assert.deepEqual(shared.renamed, [[id, 'Basia']]);
    client.end();
  }));

test('an empty, long or taken name leaves the given one, with the same answer', () =>
  withDoor(async (shared) => {
    await sit(shared, shared.invite('Piotr'), 'Kuba');
    const refused = ['', ' 42 ', 'a'.repeat(21), 'NINA', 'kuba'];
    const cookies: string[] = [];
    for (const [at, name] of refused.entries()) {
      const pass = shared.invite(`Guest${'abcde'.charAt(at)}`);
      const body = { secret: secretOf(pass), code: pass.code, name };
      const answer = await joinWith(shared, body);
      assert.equal(answer.status, 204, name);
      cookies.push(answer.headers['set-cookie']?.[0]?.split(';')[0] ?? '');
    }
    const client = await live(shared.door, cookies[0] ?? '');
    assert.deepEqual(namesOf(client), [
      'Nina',
      'Kuba',
      'Guesta',
      'Guestb',
      'Guestc',
      'Guestd',
      'Gueste',
    ]);
    client.end();
  }));

test('the message changes the name for everybody, and a taken one is dropped', () =>
  withDoor(async (shared) => {
    const { door, clock, renamed } = shared;
    const anna = await sit(shared, shared.invite('Anna'));
    const piotr = await sit(shared, shared.invite('Piotr'));
    const first = await live(door, anna.cookie);
    const second = await live(door, piotr.cookie);
    first.say({ type: 'name', name: 'Basia!' });
    await second.next((message) => JSON.stringify(message.people ?? '').includes('Basia'));
    assert.deepEqual(namesOf(second), ['Nina', 'Basia', 'Piotr']);
    assert.deepEqual(given(shared), ['Anna', 'Piotr']);

    // Her own name in another case is not taken from her.
    first.say({ type: 'name', name: 'BASIA' });
    await second.next((message) => JSON.stringify(message.people ?? '').includes('BASIA'));
    clock.advance(5_000);
    for (const name of ['nina', 'piotr']) first.say({ type: 'name', name });
    first.say({ type: 'name', name: 'Ola' });
    await second.next((message) => JSON.stringify(message.people ?? '').includes('Ola'));
    assert.deepEqual(
      renamed.map(([, name]) => name),
      ['Basia', 'BASIA', 'Ola'],
    );
    first.end();
    second.end();
  }));

test("an invited guest's name is refused, and only the one who asked hears the list again", () =>
  withDoor(async (shared) => {
    const { door, renamed } = shared;
    const anna = await sit(shared, shared.invite('Anna'));
    shared.invite('Piotr');
    const ola = await sit(shared, shared.invite('Ola'), 'PIOTR');
    const first = await live(door, anna.cookie);
    const second = await live(door, ola.cookie);
    await first.next((message) =>
      JSON.stringify(message).includes('"Ola","tone":3,"state":"here"'),
    );
    const before = { first: first.heard.length, second: second.heard.length };
    first.say({ type: 'name', name: 'piotr' });
    await until(() => first.heard.length > before.first);
    assert.equal(first.heard.at(-1)?.type, 'people');
    assert.deepEqual(namesOf(first), ['Nina', 'Anna', 'Ola']);
    // Said after it on the same line: what the others heard before it, they have heard by now.
    first.say({ type: 'select', element: { id: 'sections/Hero:section/Link' } });
    await second.next(({ type }) => type === 'select');
    assert.deepEqual(
      second.heard.slice(before.second).map(({ type }) => type),
      ['select'],
    );
    assert.deepEqual(renamed, []);
    first.end();
    second.end();
  }));

test("the word the host began with stays out of a guest's reach once they took another name", () =>
  withDoor(async (shared) => {
    const { door, renamed } = shared;
    door.rename('Kasia');
    const { cookie } = await sit(shared, shared.invite('Anna'), 'NINA');
    const client = await live(door, cookie);
    assert.deepEqual(namesOf(client), ['Kasia', 'Anna']);
    assert.deepEqual(renamed, [['host', 'Kasia']]);
    client.end();
  }));

test('a new link keeps the own name, and its join page shows it', () =>
  withDoor(async (shared) => {
    const { id } = await sit(shared, shared.invite('Anna'), 'Basia');
    const fresh = shared.door.guests.renew(id);
    const page = await shared.ask({ path: new URL(fresh.link).pathname });
    assert.equal((JSON.parse(page.text) as { name: string }).name, 'Basia');
    assert.deepEqual(given(shared), ['Anna']);
  }));

test('the sixth name in five seconds is dropped', () =>
  withDoor(async (shared) => {
    const { door, clock, renamed } = shared;
    const { cookie } = await sit(shared, shared.invite('Anna'));
    const client = await live(door, cookie);
    const other = await live(door, (await sit(shared, shared.invite('Piotr'))).cookie);
    for (const name of ['Ala', 'Ola', 'Ela', 'Ula', 'Iga', 'Ewa']) {
      client.say({ type: 'name', name });
    }
    // Said after them on the same line: once it is heard, all six were read.
    client.say({ type: 'select', element: { id: 'sections/Hero:section/Link' } });
    await other.next(({ type }) => type === 'select');
    assert.equal(renamed.length, 5);
    clock.advance(5_000);
    client.say({ type: 'name', name: 'Jan' });
    await until(() => renamed.length === 6);
    client.end();
    other.end();
  }));

test('an odd name is a broken message, and changes nothing', () =>
  withDoor(async (shared) => {
    const { door, renamed } = shared;
    const { cookie } = await sit(shared, shared.invite());
    const oddities = [
      { type: 'name', name: '' },
      { type: 'name', name: '123' },
      { type: 'name', name: 'a'.repeat(21) },
      { type: 'name', name: 7 },
      { type: 'name', name: 'Eve', tone: 0 },
    ];
    for (const oddity of oddities) {
      const client = await live(door, cookie);
      const { closed } = client;
      for (let time = 0; time < 3; time += 1) client.say(oddity);
      await closed;
    }
    assert.deepEqual(renamed, []);
  }));

test('a stranger and a guest whose access ended change nothing', () =>
  withDoor(async (shared) => {
    const { door, renamed } = shared;
    const pass = shared.invite();
    const { id, cookie } = await sit(shared, pass);
    const client = await live(door, cookie);
    door.guests.end(id);
    client.say({ type: 'name', name: 'Basia' });
    await client.closed;
    assert.deepEqual(await connect(door, cookie), { status: 404 });
    assert.deepEqual(await connect(door, '__Host-s=stranger'), { status: 404 });
    const body = { secret: secretOf(pass), code: pass.code, name: 'Basia' };
    assert.equal((await joinWith(shared, body)).status, 404);
    assert.deepEqual(renamed, []);
  }));

test("the host's new name goes on their comments too", () =>
  withDoor(({ door, renamed }) => {
    door.rename('Kasia');
    assert.deepEqual(renamed, [['host', 'Kasia']]);
    return Promise.resolve();
  }));
