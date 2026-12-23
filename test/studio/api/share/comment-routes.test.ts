import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanText } from '../../../../src/shared/values/said.ts';
import type { CommentAct, CommentView } from '../../../../src/shared/values/share.ts';
import { HOSTILE } from '../../../helpers/hostile-texts.ts';
import { openEvents } from '../../../helpers/studio/events.ts';
import { guestLive, sharingStudio, sit } from '../../../helpers/studio/sharing.ts';
import { call } from '../../../helpers/studio/studio.ts';

const PATH = '/api/v1/drafts/shop/versions/1/comments';

const commentsOf = (text: string): CommentView[] =>
  (JSON.parse(text) as { comments: CommentView[] }).comments;
const codeOf = (text: string): string => (JSON.parse(text) as { code: string }).code;

async function hostStudio() {
  const shared = await sharingStudio();
  const { studio, person } = shared;
  const json = { 'content-type': 'application/json' };
  const read = (headers: Record<string, string> = { cookie: person.cookie }, path = PATH) =>
    call(studio.port, { path, headers });
  const write = (body: unknown, headers: Record<string, string> = person, path = PATH) =>
    call(studio.port, {
      method: 'POST',
      path,
      headers: { ...headers, ...json },
      body: JSON.stringify(body),
    });
  return { ...shared, read, write };
}

const add = (text: string): CommentAct => ({ act: 'add', text, element: null });

test("the page's cookie reads and writes; the token and another site do not", async () => {
  const { studio, person, read, write, ask, errors } = await hostStudio();
  try {
    // A browser sends no Origin with a GET to its own site.
    assert.deepEqual(commentsOf((await read()).text), []);
    const written = await write(add('Too tight'));
    assert.equal(written.status, 200, written.text);
    const [first] = commentsOf(written.text);
    assert.deepEqual([first?.text, first?.mine, first?.tone], ['Too tight', true, 0]);
    assert.ok(first);
    const done = await write({ act: 'done', id: first.id, done: true });
    assert.equal(commentsOf(done.text)[0]?.done, true);
    // An act on a comment that is gone is no error: the list says it.
    const gone = await write({ act: 'thumb', id: 'gone', on: true });
    assert.equal(gone.status, 200);
    assert.equal(commentsOf(gone.text).length, 1);

    const token = { authorization: `Bearer ${studio.token}` };
    assert.equal((await read(token)).status, 401);
    assert.equal((await write(add('x'), { ...token, origin: studio.url })).status, 401);
    const other = { cookie: person.cookie, origin: 'http://evil.example' };
    assert.equal((await write(add('x'), other)).status, 403);
    const elsewhere = { cookie: person.cookie, 'sec-fetch-site': 'cross-site' };
    assert.equal((await read(elsewhere)).status, 403);

    assert.equal((await ask('PUT', '/host', { name: 'Kasia' })).status, 200);
    assert.equal(commentsOf((await write(add('mine'))).text)[0]?.by, 'Kasia');
    assert.equal(commentsOf((await read()).text).length, 2);
    assert.deepEqual(errors, []);
  } finally {
    await studio.close();
  }
});

test('a version that is not there and a body with a field too many are refused', async () => {
  const { studio, person, read, write } = await hostStudio();
  try {
    const missing = PATH.replace('/1/', '/7/');
    assert.equal(codeOf((await read(person, missing)).text), 'VERSION_NOT_FOUND');
    assert.equal(codeOf((await write(add('x'), person, missing)).text), 'VERSION_NOT_FOUND');
    for (const body of [
      { ...add('x'), by: 'somebody' },
      { act: 'done', id: 'c1', done: true, draft: 'other' },
      add(' \u202e '),
    ]) {
      const refused = await write(body);
      assert.equal(refused.status, 422, refused.text);
      assert.equal(codeOf(refused.text), 'BODY_INVALID');
    }
    assert.deepEqual(commentsOf((await read()).text), []);
  } finally {
    await studio.close();
  }
});

test('a hostile text comes back as the cleaned text it is', async () => {
  const { studio, write, errors } = await hostStudio();
  try {
    for (const [what, text] of Object.entries(HOSTILE)) {
      const [newest] = commentsOf((await write(add(text))).text);
      assert.equal(newest?.text, cleanText(text), what);
    }
    assert.deepEqual(errors, []);
  } finally {
    await studio.close();
  }
});

test("a guest's comment reaches the other guest, and the event names the draft alone", async () => {
  const { studio, person, start, invite, tunnel, clock, read, write } = await hostStudio();
  const events = await openEvents(studio.port, person);
  try {
    await start();
    const { port } = tunnel.seen;
    const anna = await guestLive(port, (await sit(port, await invite())).cookie);
    const piotr = await guestLive(port, (await sit(port, await invite('Piotr'))).cookie);
    const listed = (text: string) => (message: Record<string, unknown>) =>
      message.type === 'comment' && JSON.stringify(message).includes(text);

    // Six acts of one person at once: five count.
    for (let at = 1; at <= 6; at += 1) anna.say({ type: 'comment', act: add(`Anna ${at}`) });
    // Heard after the six, so every one of them was looked at.
    anna.say({ type: 'select', element: { id: 'sections/Hero:section/Button' } });
    await piotr.next((message) => message.type === 'select');
    await piotr.next(listed('Anna 5'));
    let event = await events.next();
    while (event.event !== 'comments') event = await events.next();
    assert.deepEqual(JSON.parse(event.data), { slug: 'shop' });

    clock.advance(5_000);
    anna.say({ type: 'comment', act: add('Anna 7') });
    await piotr.next(listed('Anna 7'));
    const kept = commentsOf((await read()).text);
    assert.deepEqual(
      kept.map((one) => [one.text, one.by, one.mine]),
      [7, 5, 4, 3, 2, 1].map((at) => [`Anna ${at}`, 'Anna', false]),
    );

    // What the host writes reaches the guests too.
    await write(add('from the host'));
    await piotr.next(listed('from the host'));
    anna.end();
    piotr.end();
  } finally {
    events.close();
    await studio.close();
  }
});
