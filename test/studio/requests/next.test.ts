import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDraft } from '../../../src/drafts/index.ts';
import {
  LISTEN_GRACE_MS,
  type NewRequest,
  TAKEN_TIMEOUT_MS,
  TOOL_GONE_MS,
} from '../../../src/studio/api/requests/request-schemas.ts';
import { NOW, shopDraft, TINY } from '../../helpers/draft/drafts.ts';
import { requestService, SAY } from '../../helpers/studio/requests.ts';
import { t } from '../../helpers/translate.ts';

const TOOL = { id: 'some-tool-1', name: 'Some tool', picksModel: true };
const OTHER = { id: 'some-tool-2', name: 'Other tool', picksModel: false };
const TALK: NewRequest = { ...SAY, ai: { model: 'sonnet', effort: 'medium' } };
const DONE = { kind: 'done' as const, message: 'Done' };
const NOTHING = { held: false, id: null, stopped: [] };

/** A studio with the drafts `shop` and `blog`. */
function twoDrafts() {
  const { store } = shopDraft();
  createDraft(store, { slug: 'blog', title: 'Blog', kit: TINY, now: NOW });
  return requestService(store);
}

test('a tool is handed one message a time: the oldest of a draft it has none taken of', async () => {
  const { clock, service } = twoDrafts();
  await service.create('shop', SAY);
  clock.advance(1);
  const first = await service.create('shop', TALK);
  clock.advance(1);
  const second = await service.create('shop', TALK);
  clock.advance(1);
  const blog = await service.create('blog', TALK);
  assert.deepEqual(await service.next(TOOL, 0).answer, { ...NOTHING, id: first.id });
  assert.equal(service.locate(first.id).request.status, 'taken');
  assert.equal(service.locate(first.id).request.by, 'Some tool');
  // Its first message is still in work: the next one is of the other draft.
  assert.deepEqual(await service.next(TOOL, 0).answer, { ...NOTHING, id: blog.id });
  assert.deepEqual(await service.next(TOOL, 0).answer, NOTHING);
  await service.settle(first.id, DONE);
  assert.deepEqual(await service.next(TOOL, 0).answer, { ...NOTHING, id: second.id });
});

test('a waiting tool is handed a message at once, also one that waited for its draft', async () => {
  const { service } = twoDrafts();
  const early = service.next(TOOL, 60_000);
  const first = await service.create('shop', TALK);
  assert.deepEqual(await early.answer, { ...NOTHING, id: first.id });
  const second = await service.create('shop', TALK);
  const later = service.next(TOOL, 60_000);
  await service.settle(first.id, DONE);
  assert.deepEqual(await later.answer, { ...NOTHING, id: second.id });
});

test('a wait ends with nothing when its time is up, a newer one replaces it or the studio stops', async () => {
  const { clock, inbox, service } = twoDrafts();
  const timed = service.next(TOOL, 30_000);
  clock.advance(30_000);
  assert.deepEqual(await timed.answer, NOTHING);
  const older = service.next(TOOL, 30_000);
  const newer = service.next(TOOL, 30_000);
  assert.deepEqual(await older.answer, NOTHING);
  inbox.close();
  assert.deepEqual(await newer.answer, NOTHING);
  assert.equal(clock.pending(), 0);
});

test('the state is working while the tool that waits on has a message in work', async () => {
  const { service } = twoDrafts();
  const state = async () => (await service.list('shop')).listening.state;
  const early = service.next(TOOL, 60_000);
  assert.equal(await state(), 'listening');
  const made = await service.create('shop', TALK);
  await early.answer;
  service.next(TOOL, 60_000);
  assert.equal(await state(), 'working');
  await service.settle(made.id, DONE);
  assert.equal(await state(), 'listening');
});

test('a wait whose caller left is handed nothing', async () => {
  const { service } = twoDrafts();
  service.next(TOOL, 30_000).cancel();
  const made = await service.create('shop', TALK);
  assert.equal(service.locate(made.id).request.status, 'waiting');
});

test('a message given back waits again as new', async () => {
  const { service } = twoDrafts();
  const made = await service.create('shop', TALK);
  await service.next(TOOL, 0).answer;
  service.step(made.id, 'reading');
  service.giveBack(made.id);
  const { request } = service.locate(made.id);
  assert.deepEqual([request.status, request.by, request.steps], ['waiting', null, []]);
  assert.equal((await service.next(TOOL, 0).answer).id, made.id);
});

test('a second tool is told that the first holds the talk, and nothing is marked', async () => {
  const { clock, service } = twoDrafts();
  const first = service.next(TOOL, 60_000);
  assert.deepEqual(await service.next(OTHER, 60_000).answer, { ...NOTHING, held: true });
  first.cancel();
  clock.advance(LISTEN_GRACE_MS - 1);
  assert.equal((await service.next(OTHER, 0).answer).held, true);
  clock.advance(1);
  assert.equal((await service.next(OTHER, 0).answer).held, false);
});

test('a message dropped in work ends the wait of its tool, or is told at its next one', async () => {
  const { service } = twoDrafts();
  const first = await service.create('shop', TALK);
  await service.next(TOOL, 0).answer;
  const waiting = service.next(TOOL, 60_000);
  await service.drop('shop', first.id);
  assert.deepEqual(await waiting.answer, { ...NOTHING, stopped: [first.id] });

  const second = await service.create('shop', TALK);
  await service.next(TOOL, 0).answer;
  await service.drop('shop', second.id);
  assert.deepEqual(await service.next(TOOL, 60_000).answer, { ...NOTHING, stopped: [second.id] });
  assert.deepEqual(await service.next(TOOL, 0).answer, NOTHING, 'told once');
});

test('a message whose tool has gone quiet for 20 seconds fails, and what the tool does counts', async () => {
  const { clock, service, told } = twoDrafts();
  const made = await service.create('shop', TALK);
  await service.next(TOOL, 0).answer;
  clock.advance(TOOL_GONE_MS - 1);
  service.step(made.id, 'reading');
  clock.advance(TOOL_GONE_MS - 1);
  assert.equal(service.locate(made.id).request.status, 'taken');
  told();
  clock.advance(2);
  const { request } = service.locate(made.id);
  assert.equal(request.status, 'failed');
  assert.deepEqual(request.answer, { kind: 'failed', reason: t('studio.requests.toolGone') });
  assert.ok(told().includes('shop'));
});

test('a tool that waits is there, however long its message takes', async () => {
  const { clock, service } = twoDrafts();
  const made = await service.create('shop', TALK);
  await service.next(TOOL, 0).answer;
  const waiting = service.next(TOOL, 2 * TAKEN_TIMEOUT_MS);
  clock.advance(TAKEN_TIMEOUT_MS + 1);
  assert.equal(service.locate(made.id).request.status, 'taken');
  waiting.cancel();
  clock.advance(TOOL_GONE_MS + 1);
  assert.equal(service.locate(made.id).request.status, 'failed');
});

test('after a restart a taken message fails unless its tool calls again', async () => {
  for (const returns of [false, true]) {
    const first = twoDrafts();
    const made = await first.service.create('shop', TALK);
    await first.service.next(TOOL, 0).answer;
    first.inbox.close();
    const { clock, service } = requestService(first.store, first.clock.now());
    if (returns) service.next(TOOL, 60_000);
    clock.advance(TOOL_GONE_MS + 1);
    assert.equal(service.locate(made.id).request.status, returns ? 'taken' : 'failed');
  }
});

test('an inbox take answers the talk only while no tool holds it', async () => {
  const { clock, inbox, service } = twoDrafts();
  const plain = await service.create('shop', SAY);
  const first = await service.create('shop', TALK);
  await service.next(TOOL, 0).answer;
  const second = await service.create('shop', TALK);
  assert.deepEqual(
    service.ended(true, 'Inbox tool').map((one) => one.id),
    [plain.id],
  );
  assert.equal(service.hasWaiting(), false, 'the message waits for the tool that holds the talk');
  const waiting = inbox.wait(60_000);
  service.began('Inbox tool');
  assert.deepEqual(service.listening().tool, { name: 'Some tool', picksModel: true });
  // The tool goes quiet: its message fails, and the waiting take gets the other one.
  clock.advance(TOOL_GONE_MS + 1);
  assert.equal(service.locate(first.id).request.status, 'failed');
  assert.deepEqual(await waiting.items, []);
  assert.deepEqual(
    service.ended(true, 'Inbox tool').map((one) => one.id),
    [second.id],
  );
  assert.equal(service.locate(second.id).request.by, 'Inbox tool');
});

test('the pages hear which tool listens', async () => {
  const { heard, service } = twoDrafts();
  const waiting = service.next(TOOL, 60_000);
  assert.deepEqual(heard[0], {
    type: 'listening',
    data: {
      state: 'listening',
      since: NOW.toISOString(),
      tool: { name: 'Some tool', picksModel: true },
    },
  });
  waiting.cancel();
});
