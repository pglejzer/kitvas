// A change an AI tool made for a message of this page becomes a step of the page's own history:
// one step a message, undone and redone like any other, and the server hears what was decided.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Answer } from '../../../../../client/studio/edit/api.ts';
import { readGesture, readList } from '../../../../../client/studio/edit/history/keep-shape.ts';
import { undoableIndex } from '../../../../../client/studio/edit/history/rail.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type { EditOutcome } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import type { ChangeEvent } from '../../../../../src/studio/api/requests/change-schemas.ts';
import type { RequestView } from '../../../../../src/studio/api/requests/request-schemas.ts';
import {
  applied,
  CARD,
  gap,
  gesture,
  hunk,
  id,
  SCSS,
  setup,
  swap,
  TSX,
  variant,
} from './history-setup.ts';

const MESSAGE = '11111111-1111-4111-8111-111111111111';
const LABEL = 'ai.variant.label';

const message = (over: Partial<RequestView> = {}): RequestView => ({
  id: MESSAGE,
  kind: 'say',
  elements: [CARD],
  context: { width: null, state: null, option: null },
  text: 'Make the card calmer',
  version: 1,
  at: '2026-12-22T10:00:00.000Z',
  status: 'answered',
  note: null,
  stale: false,
  answer: null,
  ai: { model: 'sonnet', effort: 'medium' },
  follows: null,
  images: [],
  steps: [],
  changed: true,
  decision: null,
  by: 'Tool',
  team: false,
  parts: [],
  ...over,
});

/** The change that wrote `to` over `from`, with ETag `etag` for the TSX file. */
function change(
  from: string,
  to: string,
  over: Partial<Omit<ChangeEvent, 'outcome'>> & { outcome?: Partial<ChangeEvent['outcome']> } = {},
): ChangeEvent {
  const { outcome, ...fields } = over;
  return {
    slug: 'demo',
    request: MESSAGE,
    tab: null,
    undo: false,
    first: true,
    ops: [hunk(from, to)],
    ...fields,
    outcome: {
      outcome: 'applied',
      version: 1,
      started: false,
      etags: { [TSX]: `"${to}"` },
      merged: false,
      inverse: [hunk(to, from)],
      renames: {},
      created: [],
      dropped: [],
      ...outcome,
    },
  };
}

const answers = (count: number): Answer<EditOutcome>[] =>
  Array.from({ length: count }, () => applied(false, { inverse: [hunk('x', 'y')] }));

test('two changes of one message are one step, and one undo sends both inverses', async () => {
  const { store, history, requests, decisions } = setup(answers(3));
  await history.adopt(change('a', 'b'));
  await history.adopt(change('b', 'c', { first: false }));
  assert.equal(requests.length, 0, 'the studio wrote it: nothing is sent');
  assert.equal(store.get().undo.length, 1);
  assert.equal(store.get().changes.length, 1);
  assert.equal(await history.undo(), true);
  assert.deepEqual(requests[0]?.ops, [hunk('c', 'b'), hunk('b', 'a')]);
  assert.deepEqual(decisions, [[MESSAGE, false]]);
  assert.equal(store.get().undo.length, 0);
  assert.equal(await history.redo(), true);
  assert.deepEqual(
    requests.slice(1).map((request) => request.ops),
    [[hunk('a', 'b')], [hunk('b', 'c')]],
  );
  assert.deepEqual(decisions.slice(1), [[MESSAGE, true]], 'one word for the whole redo');
  assert.equal(store.get().undo.length, 1);
  assert.deepEqual(store.get().undo[0]?.message, { id: MESSAGE, undone: false });
});

test('the undo of an undo step marks the message kept, and its redo undone', async () => {
  const { store, history, decisions } = setup(answers(2));
  await history.adopt(change('a', 'b'));
  await history.adopt(change('b', 'a', { undo: true }));
  assert.equal(store.get().undo.length, 2, 'putting back is a step of its own');
  await history.undo();
  await history.redo();
  assert.deepEqual(decisions, [
    [MESSAGE, true],
    [MESSAGE, false],
  ]);
});

test('a message put back leaves the change list; Ctrl+Z brings its line back', async () => {
  const { store, history } = setup(answers(2));
  await history.adopt(change('a', 'b'));
  assert.equal(store.get().changes.length, 1);
  await history.adopt(change('b', 'a', { undo: true }));
  assert.equal(store.get().changes.length, 0);
  const { undo } = store.get();
  assert.equal(undo.length, 2);
  assert.deepEqual(readList(JSON.parse(JSON.stringify(undo)), readGesture), undo);
  await history.undo();
  assert.equal(store.get().changes.length, 1);
  await history.redo();
  assert.equal(store.get().changes.length, 0);
});

test('a message put back in several changes ends the same', async () => {
  const { store, history } = setup(answers(3));
  await history.adopt(change('a', 'c'));
  await history.adopt(change('c', 'b', { undo: true }));
  await history.adopt(change('b', 'a', { undo: true, first: false }));
  assert.equal(store.get().changes.length, 0);
  await history.undo();
  assert.equal(store.get().changes.length, 1);
  await history.redo();
  assert.equal(store.get().changes.length, 0);
  await history.adopt(change('a', 'c'));
  assert.equal(store.get().changes.length, 1);
});

test('another message with the same words keeps its own line', async () => {
  const other = '22222222-2222-4222-8222-222222222222';
  const { store, history } = setup(answers(2));
  store.set({ requests: [message(), message({ id: other })] });
  await history.adopt(change('a', 'b'));
  await history.adopt(change('b', 'c', { request: other }));
  const lines = () => store.get().changes.map((line) => line.message);
  await history.adopt(change('b', 'a', { undo: true }));
  assert.deepEqual(lines(), [other]);
  await history.undo();
  assert.deepEqual(lines(), [other, MESSAGE]);
  await history.redo();
  assert.deepEqual(lines(), [other]);
});

test("a person's edit between two changes keeps its own step", async () => {
  const { store, history, decisions } = setup(answers(2));
  await history.adopt(change('a', 'b'));
  await history.apply(gesture(gap('13px', '8px')));
  await history.adopt(change('b', 'c', { first: false }));
  const { undo, changes } = store.get();
  assert.deepEqual(
    undo.map((step) => step.message?.id),
    [MESSAGE, undefined, MESSAGE],
  );
  assert.deepEqual(
    changes.map((line) => line.by),
    ['claude', 'person', 'claude'],
  );
  await history.undo();
  assert.equal(decisions.length, 1);
  await history.undo();
  assert.equal(decisions.length, 1, "the person's own step decides nothing");
});

test('the change list names the tool as the author, with the files, and the step has its undo', async () => {
  const { store, history } = setup([]);
  store.set({ requests: [message()] });
  await history.adopt(change('a', 'b'));
  const { changes, undo } = store.get();
  assert.deepEqual(
    changes.map(({ by, label, files }) => ({ by, label, files })),
    [{ by: 'claude', label: LABEL, files: [TSX] }],
  );
  assert.equal(undoableIndex(changes, undo[0]), 0);
});

test("a later change of the message replaces its own line, not another writer's", async () => {
  const { store, history } = setup(answers(1));
  await history.adopt(change('a', 'b'));
  const other = { by: 'claude', id: null, label: 'Other', offKit: false, at: 2_000 } as const;
  store.set({ changes: [...store.get().changes, { ...other, files: [SCSS] }] });
  await history.adopt(change('b', 'c', { first: false }));
  assert.deepEqual(
    store.get().changes.map((line) => line.label),
    ['Other', LABEL],
  );
  await history.undo();
  assert.deepEqual(
    store.get().changes.map((line) => line.label),
    ['Other'],
  );
});

test('the elements of the message are ringed once and noted by their names after the change', async () => {
  const { store, history, flashed } = setup([]);
  store.set({ requests: [message()], selection: [CARD] });
  await history.adopt(change('a', 'b', { outcome: { renames: swap } }));
  assert.deepEqual(flashed, [[id]]);
  const note = { count: 1, ids: [id], files: [TSX], live: [], tool: true };
  assert.deepEqual(store.get().applied, note);
  assert.deepEqual(store.get().selection, [id]);
  assert.equal(store.get().busy, false);
});

test('a selected element whose id a change gave away is stood for by the one around it', async () => {
  const stack = 'sections/Pricing:section/Stack';
  const { store, history } = setup(answers(1));
  store.set({ selection: [CARD] });
  // The first card was taken out, and the second one has its id now.
  await history.adopt(change('a', 'b', { outcome: { renames: { [id]: CARD } } }));
  assert.deepEqual(store.get().selection, [stack]);
  // The person's own removal leaves nothing selected, after a tool's change too.
  store.set({ selection: [CARD] });
  await history.apply(gesture({ op: 'removeElement', id: CARD }));
  assert.deepEqual(store.get().selection, []);
});

test('a change that comes while an edit is on its way keeps the newer ETag', async () => {
  // The studio wrote the edit first and the change after it, and the edit's answer comes last.
  const older = applied(false, { etags: { [TSX]: '"older"' } });
  const { store, history } = setup([older]);
  const edit = history.apply(gesture(variant(id)));
  await Promise.resolve();
  const adopted = history.adopt(change('a', 'b'));
  assert.equal(store.get().etags[TSX], '"b"', 'at once, not when its turn comes');
  await Promise.all([edit, adopted]);
  assert.equal(store.get().etags[TSX], '"b"');
  assert.deepEqual(
    store.get().undo.map((step) => step.message?.id),
    [undefined, MESSAGE],
  );
});

test('an edit the studio placed on top of the change has the newer ETag', async () => {
  // `merged`: the file had changed since the ETags the edit was sent with.
  const newer = applied(false, { etags: { [TSX]: '"newer"' }, merged: true });
  const { store, history } = setup([newer]);
  const edit = history.apply(gesture(variant(id)));
  await Promise.resolve();
  await Promise.all([history.adopt(change('a', 'b')), edit]);
  assert.equal(store.get().etags[TSX], '"newer"');
});

test('a change that waits for its turn never replaces the ETag of the edit before it', async () => {
  const newer = applied(false, { etags: { [TSX]: '"newer"' } });
  const { store, history } = setup([applied(), newer]);
  const first = history.apply(gesture(gap('13px', '8px')));
  const second = history.apply(gesture(variant(id)));
  await Promise.all([history.adopt(change('a', 'b')), first, second]);
  assert.equal(store.get().etags[TSX], '"newer"');
});

test('the step survives a reload, and a later change still folds into it', async () => {
  const { store: before, history: first } = setup([]);
  await first.adopt(change('a', 'b'));
  const kept = readList(JSON.parse(JSON.stringify(before.get().undo)), readGesture) ?? [];
  assert.deepEqual(kept, before.get().undo);
  const { store, history, decisions } = setup(answers(1));
  store.set({ undo: kept });
  await history.adopt(change('b', 'c', { first: false }));
  assert.equal(store.get().undo.length, 1);
  await history.undo();
  assert.deepEqual(decisions, [[MESSAGE, false]]);
});

test('a kept step whose message does not fit is dropped', () => {
  const step = { ops: [hunk('a', 'b')], label: 'x' };
  assert.equal(readGesture({ ...step, message: { id: 7, undone: false } }), null);
  assert.equal(readGesture({ ...step, message: { id: MESSAGE } }), null);
});

test('an edit is refused while a message is at work: nothing is sent and the preview goes back', async () => {
  const { store, history, requests, sent } = setup(answers(1));
  store.set({ requests: [message({ status: 'taken' })] });
  // An element the message does not name: the whole page is held.
  assert.equal(await history.apply(gesture(variant(id))), null);
  assert.equal(requests.length, 0);
  assert.deepEqual(
    sent.map((body) => body.type),
    ['drop-back', 'unpreview'],
  );
  assert.equal(store.get().busy, false);
  store.set({ requests: [message()] });
  await history.apply(gesture(variant(id)));
  assert.equal(requests.length, 1, 'free again when the tool is done');
});

test('the step of a message at work is not undone until the tool is done', async () => {
  const { store, history, requests, decisions } = setup(answers(1));
  store.set({ requests: [message({ status: 'taken' })] });
  await history.adopt(change('a', 'b'));
  assert.equal(await history.undo(), false);
  assert.equal(requests.length, 0);
  assert.equal(store.get().undo.length, 1);
  store.set({ requests: [message()] });
  assert.equal(await history.undo(), true);
  assert.deepEqual(decisions, [[MESSAGE, false]]);
});

test('an undo that was not applied decides nothing', async () => {
  const { history, decisions } = setup([]);
  await history.adopt(change('a', 'b'));
  assert.equal(await history.undo(), false);
  assert.deepEqual(decisions, []);
});

test('the mark goes out before the next undo or redo is sent', async () => {
  const { history, requests, decisions } = setup(answers(2));
  await history.adopt(change('a', 'b'));
  const order: number[] = [];
  const undone = history.undo().then(() => order.push(decisions.length));
  const redone = history.redo().then(() => order.push(decisions.length));
  await Promise.all([undone, redone]);
  assert.deepEqual(order, [1, 2]);
  const sentOps: EditOp[][] = requests.map((request) => request.ops);
  assert.deepEqual(sentOps[0], [hunk('b', 'a')]);
});
