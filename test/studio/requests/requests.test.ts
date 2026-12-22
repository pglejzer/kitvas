import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDraft } from '../../../src/drafts/index.ts';
import { KitvasError } from '../../../src/shared/index.ts';
import {
  LISTEN_GRACE_MS,
  TAKEN_TIMEOUT_MS,
} from '../../../src/studio/api/requests/request-schemas.ts';
import { RequestError } from '../../../src/studio/http/problem.ts';
import { readRequests, type StoredChange } from '../../../src/studio/requests/request-file.ts';
import { NOW, shopDraft, TINY, tempDrafts } from '../../helpers/draft/drafts.ts';
import { BUTTON, SAY, requestService as setup } from '../../helpers/studio/requests.ts';

const BY = 'Some tool';
const VARIANTS = {
  kind: 'variants' as const,
  variants: [{ label: 'Bold', changes: [{ kind: 'text' as const, id: BUTTON, value: 'Go' }] }],
};
const CHANGE: StoredChange = {
  at: NOW.toISOString(),
  version: 1,
  ops: [{ op: 'setText', id: BUTTON, value: 'Go', before: 'Start' }],
  inverse: [{ op: 'setText', id: BUTTON, value: 'Start', before: 'Go' }],
  links: [{ element: BUTTON, to: { draft: 'cart' }, before: null }],
  routes: [{ flow: 'buying', path: '/cart', to: { draft: 'cart' }, before: null }],
};

const codeOf = (code: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === code;

test('a request waits on disk, a take hands it to Claude, and an answer closes it', async () => {
  const { store, clock, service, told } = setup();
  assert.equal((await service.list('shop')).listening.state, 'off');
  const made = await service.create('shop', SAY);
  assert.equal(made.status, 'waiting');
  assert.equal(made.stale, false);
  assert.deepEqual(made.elements, [BUTTON]);
  assert.deepEqual(told(), ['shop']);
  assert.equal(readRequests(store, 'shop').length, 1);
  assert.equal(service.hasWaiting(), true);

  const handed = service.ended(true, BY);
  assert.deepEqual(handed, [
    { id: made.id, slug: 'shop', kind: 'say', text: 'Make it stand out', elements: [BUTTON] },
  ]);
  assert.equal(service.hasWaiting(), false);
  const working = await service.list('shop');
  assert.equal(working.requests[0]?.status, 'taken');
  assert.equal(working.requests[0]?.by, BY);
  assert.equal(working.listening.state, 'working');
  assert.equal(working.listening.since, NOW.toISOString());
  told();

  clock.advance(2_000);
  const answered = await service.settle(made.id, VARIANTS);
  assert.equal(answered.status, 'answered');
  assert.deepEqual(answered.answer, VARIANTS);
  // Claude was seen a moment ago: still listening until the grace ends.
  assert.equal((await service.list('shop')).listening.state, 'listening');
  assert.deepEqual(told(), ['shop']);
  clock.advance(LISTEN_GRACE_MS + 1);
  assert.equal((await service.list('shop')).listening.state, 'off');
  assert.deepEqual(told(), ['shop'], 'the end of the grace is told by itself');
});

test('a taken request whose session is gone waits again after 15 minutes', async () => {
  const { clock, inbox, service } = setup();
  const made = await service.create('shop', SAY);
  service.ended(true, BY);
  // The next take of a new session waits; the expiry hands the request back to it at once.
  const waiting = inbox.wait(60_000);
  service.began(BY);
  clock.advance(TAKEN_TIMEOUT_MS - 1);
  assert.equal(inbox.waiting(), true);
  clock.advance(2);
  assert.deepEqual(await waiting.items, []);
  assert.equal(waiting.given(), true);
  const again = service.ended(true, BY);
  assert.deepEqual(
    again.map((one) => one.id),
    [made.id],
  );
  // Taken again: the session that holds it now may answer it.
  const done = await service.settle(made.id, { kind: 'done', message: 'Done' });
  assert.equal(done.status, 'answered');
});

test('a waiting request survives a restart of the studio', async () => {
  const first = setup();
  const made = await first.service.create('shop', SAY);
  first.inbox.close();
  const second = setup(first.store);
  assert.equal(second.service.hasWaiting(), true);
  assert.deepEqual(
    second.service.ended(true, BY).map((one) => one.id),
    [made.id],
  );
});

test('only a taken request takes an answer; a dropped one never does', async () => {
  const { service } = setup();
  const made = await service.create('shop', SAY);
  await assert.rejects(service.settle(made.id, VARIANTS), codeOf('REQUEST_NOT_TAKEN'));
  service.ended(true, BY);
  const dropped = await service.drop('shop', made.id);
  assert.equal(dropped.status, 'dropped');
  await assert.rejects(
    service.settle(made.id, { kind: 'failed', reason: 'No' }),
    codeOf('REQUEST_NOT_TAKEN'),
  );
  assert.deepEqual(service.ended(true, BY), []);
  const unknown = '00000000-0000-4000-8000-000000000009';
  await assert.rejects(service.drop('shop', unknown), codeOf('REQUEST_NOT_FOUND'));
  await assert.rejects(service.settle(unknown, VARIANTS), codeOf('REQUEST_NOT_FOUND'));
  await assert.rejects(service.show(unknown), codeOf('REQUEST_NOT_FOUND'));
  await assert.rejects(service.list('nope'), codeOf('DRAFT_NOT_FOUND'));
});

test('a variant that names a file outside the sources is refused with its pointer', async () => {
  const { service } = setup();
  const made = await service.create('shop', SAY);
  service.ended(true, BY);
  const bad = {
    kind: 'variants' as const,
    variants: [{ label: 'Out', changes: [{ kind: 'text' as const, id: '../x:div', value: 'Go' }] }],
  };
  await assert.rejects(service.settle(made.id, bad), (error: unknown) => {
    assert.ok(error instanceof RequestError);
    assert.equal(error.code, 'BODY_INVALID');
    assert.deepEqual(
      error.errors.map((one) => one.pointer),
      ['/variants/0/changes/0/id'],
    );
    return true;
  });
  // Still taken: a corrected answer is taken.
  assert.equal((await service.settle(made.id, VARIANTS)).status, 'answered');
});

test('a new listening state is told to every draft, a request change only to its own', async () => {
  const { store } = shopDraft();
  createDraft(store, { slug: 'blog', title: 'Blog', kit: TINY, now: NOW });
  const { inbox, service, told } = setup(store);
  await service.create('blog', SAY);
  assert.deepEqual(told(), ['blog']);
  const waiting = inbox.wait(60_000);
  service.began(BY);
  assert.deepEqual(told().sort(), ['blog', 'shop']);
  waiting.cancel();
  await waiting.items;
  assert.equal(waiting.given(), false, 'a take whose caller left is handed nothing');
  assert.deepEqual(service.ended(waiting.given(), BY), []);
  assert.equal(service.hasWaiting(), true);
});

test('a new listening state is told once for the studio, also with no drafts', async () => {
  const { heard, inbox, service } = setup(tempDrafts().store);
  assert.deepEqual(service.listening(), { state: 'off', since: null, tool: null });
  const waiting = inbox.wait(60_000);
  service.began(BY);
  const listening = {
    state: 'listening',
    since: NOW.toISOString(),
    tool: { name: BY, picksModel: false },
  };
  assert.deepEqual(heard, [{ type: 'listening', data: listening }]);
  assert.deepEqual(service.listening(), listening);
  // The same state read again is no change.
  service.began(BY);
  assert.equal(heard.length, 1);
  waiting.cancel();
  await waiting.items;
});

test('a new state with drafts is told once for the studio and once to each draft', async () => {
  const { store } = shopDraft();
  createDraft(store, { slug: 'blog', title: 'Blog', kit: TINY, now: NOW });
  const { heard, inbox, service } = setup(store);
  const waiting = inbox.wait(60_000);
  service.began(BY);
  assert.deepEqual(
    heard.map((one) => one.type),
    ['listening', 'requests', 'requests'],
  );
  waiting.cancel();
  await waiting.items;
});

test('what a tool does and changes is kept with its taken request, and the page hears of it', async () => {
  const { store, service, told } = setup();
  const made = await service.create('shop', SAY);
  assert.throws(() => service.step(made.id, 'reading'), codeOf('REQUEST_NOT_TAKEN'));
  const keep = () =>
    service.update(made.id, (request) => ({ ...request, changes: [...request.changes, CHANGE] }));
  assert.throws(keep, codeOf('REQUEST_NOT_TAKEN'));
  service.ended(true, BY);
  told();
  service.step(made.id, 'reading');
  assert.deepEqual(told(), ['shop']);
  service.step(made.id, 'reading');
  assert.deepEqual(told(), [], 'the same step again is no news');
  service.step(made.id, 'changing');
  keep();
  assert.deepEqual(told(), ['shop', 'shop']);
  assert.deepEqual(service.locate(made.id).request.changes, [CHANGE]);
  const view = (await service.list('shop')).requests[0];
  assert.deepEqual(view?.steps, ['reading', 'changing']);
  assert.equal(view?.changed, true);
  assert.ok(view && !('changes' in view), 'the page never gets the changes');
  assert.equal(readRequests(store, 'shop')[0]?.changes.length, 1);
});

test('messages are marked as kept or undone together, and an unknown id is passed over', async () => {
  const { service, told } = setup();
  const first = await service.create('shop', SAY);
  const second = await service.create('shop', { ...SAY, follows: first.id });
  service.ended(true, BY);
  await service.settle(first.id, { kind: 'done', message: 'Done' });
  await service.settle(second.id, { kind: 'done', message: 'Done' });
  told();
  service.decided([first.id, second.id, '00000000-0000-4000-8000-000000000009'], 'kept');
  assert.deepEqual(told(), ['shop']);
  const { requests } = await service.list('shop');
  assert.deepEqual(
    requests.map((one) => [one.id, one.follows, one.decision]),
    [
      [second.id, first.id, 'kept'],
      [first.id, null, 'kept'],
    ],
  );
});

test('once the studio stops, a take is handed nothing and no timer is left', async () => {
  const { clock, inbox, service } = setup();
  await service.create('shop', SAY);
  service.ended(true, BY);
  assert.ok(clock.pending() > 0);
  inbox.close();
  assert.equal(clock.pending(), 0);
  assert.deepEqual(service.ended(true, BY), []);
});
