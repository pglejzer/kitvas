import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EditStudioBody } from '../../../../../client/channel/edit-protocol.ts';
import type { Answer } from '../../../../../client/studio/edit/api.ts';
import type { Bridge } from '../../../../../client/studio/edit/bridge.ts';
import {
  createHistory,
  GROUP_MS,
  type HistoryIo,
} from '../../../../../client/studio/edit/history/history.ts';
import { readGesture, readList } from '../../../../../client/studio/edit/history/keep-shape.ts';
import { clientInverse } from '../../../../../client/studio/edit/history/steps.ts';
import { createStore, elementOf, type Gesture } from '../../../../../client/studio/edit/store.ts';
import {
  type EditOp,
  type SimpleOp,
  inverse as serverInverse,
} from '../../../../../src/edit/index.ts';
import type { EditOutcome, EditRequest } from '../../../../../src/studio/api/edit/edit-schemas.ts';

const id = 'sections/Pricing:section/Stack/Card.2';
const CARD = 'sections/Pricing:section/Stack/Card';
const TSX = 'src/tsx/sections/Pricing.tsx';
const SCSS = 'src/scss/sections/pricing.scss';

type SetStyle = Extract<EditOp, { op: 'setStyle' }>;
type Applied = Extract<EditOutcome, { outcome: 'applied' }>;

const gap = (value: string, before: string | null, newRule = false): SetStyle => ({
  op: 'setStyle',
  id,
  className: 'card',
  property: 'gap',
  value: { raw: value },
  before: before === null ? null : { raw: before },
  newRule,
});
const gesture = (op: EditOp, label = 'Set gap'): Gesture => ({ ops: [op], label });
const variant = (element: string): SimpleOp => ({
  op: 'setProp',
  id: element,
  name: 'variant',
  value: { kind: 'string', value: 'outline' },
  before: { kind: 'string', value: 'solid' },
  after: null,
});
/** A server-made inverse: what undo of a structural step sends. */
const hunk = (find: string, replace: string): EditOp => ({
  op: 'patch',
  file: TSX,
  hunks: [{ find, replace }],
});
const move: EditOp = { op: 'moveElement', id, anchor: CARD, place: 'before' };
/** What moving the second card before the first does to the two ids. */
const swap = { [CARD]: id, [id]: CARD };

const applied = (
  started = false,
  extra: Partial<Omit<Applied, 'outcome'>> = {},
): Answer<EditOutcome> => ({
  ok: true,
  status: 200,
  body: {
    outcome: 'applied',
    version: 2,
    started,
    etags: { [SCSS]: '"new"' },
    merged: false,
    inverse: [],
    renames: {},
    created: [],
    dropped: [],
    ...extra,
  },
});
const conflictAnswer = (reason: 'changed' | 'gone' = 'changed'): Answer<EditOutcome> => ({
  ok: true,
  status: 200,
  body: {
    outcome: 'conflict',
    version: 2,
    index: 0,
    reason,
    file: TSX,
    text: 'x',
    etag: '"theirs"',
  },
});

function setup(answers: Answer<EditOutcome>[], state?: HistoryIo['state']) {
  const store = createStore('demo');
  store.set({
    edit: {
      slug: 'demo',
      version: 1,
      session: null,
      format: 'scss',
      etags: {},
      things: [],
      tokens: [],
    },
    etags: { [SCSS]: '"old"', [TSX]: '"old-tsx"' },
  });
  const requests: EditRequest[] = [];
  const sent: EditStudioBody[] = [];
  let clock = 1_000;
  const io: HistoryIo = {
    post: async (_slug, request) => {
      requests.push(request);
      const next = answers.shift();
      return next ?? { ok: false, status: 0, code: null };
    },
    now: () => clock,
    ...(state ? { state } : {}),
  };
  const stub = {} as unknown as HTMLElement;
  const flashed: string[][] = [];
  const bridge = {
    send: (body: EditStudioBody) => sent.push(body),
    flash: (ids: readonly string[]) => flashed.push([...ids]),
  } as unknown as Bridge;
  const history = createHistory({ slug: 'demo', main: stub, panel: stub, store, bridge }, io);
  return { store, history, requests, sent, flashed, tick: (ms: number) => (clock += ms) };
}

test('apply, undo and redo send the op, its inverse, and the op again', async () => {
  const { store, history, requests } = setup([applied(), applied(), applied()]);
  const op = gap('13px', '8px');
  await history.apply(gesture(op));
  assert.equal(store.get().undo.length, 1);
  await history.undo();
  await history.redo();
  assert.deepEqual(
    requests.map((request) => request.ops),
    [[op], [serverInverse(op)], [op]],
  );
  assert.equal(store.get().undo.length, 1);
  assert.equal(store.get().redo.length, 0);
  assert.equal(store.get().etags[SCSS], '"new"');
});

test('an undo, a redo and a change a button made flash what they touched; an edit by hand does not', async () => {
  const { history, flashed } = setup([applied(), applied(), applied(), applied(), applied()]);
  await history.apply(gesture(gap('13px', '8px')));
  assert.deepEqual(flashed, [], 'the hand on the element needs no ring');
  await history.undo();
  await history.redo();
  assert.deepEqual(flashed, [[id], [id]]);
  await history.apply({ ...gesture(variant(CARD), 'Use the outline card'), flash: true });
  assert.deepEqual(flashed[2], [CARD]);
  // What the answer renamed or created is named as it is after the change.
  const moved = applied(false, {
    renames: swap,
    created: ['sections/Pricing:section/Stack/Card.3'],
  });
  const { history: other, flashed: rings } = setup([moved]);
  await other.apply({ ops: [move], label: 'Move', flash: true });
  assert.deepEqual(rings, [[CARD, 'sections/Pricing:section/Stack/Card.3']]);
});

test('a refused or lost change flashes nothing', async () => {
  const { history, flashed } = setup([]);
  await history.apply({ ...gesture(gap('13px', '8px')), flash: true });
  assert.deepEqual(flashed, []);
});

test('undo of a structural gesture sends its undoOps, and redo the inverse the undo answered with', async () => {
  const { store, history, requests } = setup([
    applied(false, { inverse: [hunk('b', 'a')], renames: swap }),
    applied(false, { inverse: [hunk('a', 'b')] }),
    applied(false, { inverse: [hunk('b', 'a2')] }),
    applied(),
  ]);
  await history.apply({ ops: [move], label: 'Move' });
  assert.deepEqual(store.get().undo[0]?.undoOps, [hunk('b', 'a')]);
  await history.undo();
  assert.deepEqual(store.get().redo[0]?.ops, [hunk('b', 'a')]);
  assert.deepEqual(store.get().redo[0]?.undoOps, [hunk('a', 'b')]);
  await history.redo();
  await history.undo();
  assert.deepEqual(
    requests.map((request) => request.ops),
    [[move], [hunk('b', 'a')], [hunk('a', 'b')], [hunk('b', 'a2')]],
  );
  assert.equal(store.get().undo.length, 0);
  assert.equal(store.get().redo.length, 1);
});

test('an answer moves the selection, hidden elements and the change list, never the steps', async () => {
  const prop = variant(id);
  const { store, history, requests } = setup([
    applied(),
    applied(false, { inverse: [hunk('b', 'a')], renames: swap }),
    // The undo's own answer cannot tell where the moved card went: the step's renames can.
    applied(),
    applied(),
  ]);
  await history.apply(gesture(prop, 'Set variant'));
  store.set({ selection: [id], hidden: [CARD], hovered: id, menu: { id, x: 1, y: 2 } });
  await history.apply({ ops: [move], label: 'Move' });
  assert.deepEqual(store.get().selection, [CARD]);
  assert.deepEqual(store.get().hidden, [id]);
  assert.equal(store.get().hovered, CARD);
  assert.equal(store.get().menu?.id, CARD);
  // Both lines are about the card that moved, which is `Card` now.
  assert.deepEqual(
    store.get().changes.map((change) => change.id),
    [CARD, CARD],
  );
  assert.deepEqual(store.get().undo[0]?.ops, [prop]);
  await history.undo();
  assert.deepEqual(store.get().selection, [id]);
  assert.deepEqual(store.get().hidden, [CARD]);
  await history.undo();
  assert.deepEqual(requests[3]?.ops, [serverInverse(prop)]);
});

test('a step under a removal keeps the removed element id, so its undo finds it again', async () => {
  const prop = variant(CARD);
  const { store, history, requests } = setup([
    applied(),
    // The second card takes the removed one's id.
    applied(false, { inverse: [hunk('x', 'y')], renames: { [id]: CARD } }),
    applied(false, { renames: { [CARD]: id }, created: [CARD] }),
    applied(),
  ]);
  await history.apply(gesture(prop, 'Set variant'));
  store.set({ selection: [CARD] });
  await history.apply({ ops: [{ op: 'removeElement', id: CARD }], label: 'Delete' });
  // `Card` names the other card now: the removed one leaves the selection.
  assert.deepEqual(store.get().selection, []);
  await history.undo();
  await history.undo();
  assert.deepEqual(requests[3]?.ops, [serverInverse(prop)]);
});

test('a deleted element that no other one replaces leaves the selection too', async () => {
  // The last of its siblings: nothing is renamed, so only the delete itself says it is gone.
  const { store, history } = setup([applied(false, { inverse: [hunk('x', 'y')] })]);
  store.set({ selection: [CARD, id] });
  await history.apply({ ops: [{ op: 'removeElement', id: CARD }], label: 'Delete' });
  assert.deepEqual(store.get().selection, [id]);
});

test('a thing taken off the board takes its elements out of the selection', async () => {
  // The answer of a request that wrote the board carries the board as it is now.
  const left = [{ name: 'Button2', x: 0, y: 0, box: 320, card: 1280 }];
  const { store, history } = setup([applied(false, { inverse: [hunk('x', 'y')], things: left })]);
  store.set({
    selection: ['board/Button1:div', 'board/Button1:div/Button', 'board/Button2:div', id],
  });
  await history.apply({ ops: [{ op: 'removeThing', name: 'Button1' }], label: 'Delete' });
  assert.deepEqual(store.get().selection, ['board/Button2:div', id]);
});

test('a gesture that asks for it selects what its answer created', async () => {
  const { store, history } = setup([
    applied(false, { inverse: [hunk('x', 'y')], created: [CARD], renames: { [CARD]: id } }),
    applied(false, { inverse: [hunk('y', 'z')], created: [CARD] }),
  ]);
  store.set({ selection: [CARD] });
  const insert: Gesture & { selectCreated?: boolean } = {
    ops: [{ op: 'insertElement', anchor: CARD, place: 'before', source: '<Card />' }],
    label: 'Insert',
    selectCreated: true,
  };
  await history.apply(insert);
  assert.deepEqual(store.get().selection, [CARD]);
  // Without the wish, the selection only follows the renames.
  store.set({ selection: [id] });
  await history.apply({ ops: insert.ops, label: 'Insert' });
  assert.deepEqual(store.get().selection, [id]);
});

test('a step whose inverse nobody knows is dropped by undo, so older steps stay reachable', async () => {
  const { store, history, requests } = setup([applied(), applied(), applied()]);
  await history.apply(gesture(gap('13px', '8px')));
  // A structural answer without an inverse: undo cannot send anything for it.
  await history.apply({ ops: [move], label: 'Move' });
  await history.undo();
  assert.equal(requests.length, 2);
  assert.equal(store.get().undo.length, 1);
  await history.undo();
  assert.deepEqual(requests[2]?.ops, [serverInverse(gap('13px', '8px'))]);
});

test('a new edit clears the redo stack', async () => {
  const { store, history } = setup([applied(), applied(), applied()]);
  await history.apply(gesture(gap('13px', '8px')));
  await history.undo();
  assert.equal(store.get().redo.length, 1);
  await history.apply(gesture(gap('20px', '8px')));
  assert.equal(store.get().redo.length, 0);
});

test('the first applied edit records the version it started', async () => {
  const { store, history } = setup([applied(true)]);
  await history.apply(gesture(gap('13px', '8px')));
  assert.equal(store.get().edit?.version, 2);
  assert.equal(store.get().edit?.session?.version, 2);
});

test('the change list marks a raw style value as off-kit', async () => {
  const { store, history } = setup([applied()]);
  await history.apply(gesture(gap('13px', '8px')));
  const [entry] = store.get().changes;
  assert.equal(entry?.by, 'person');
  assert.equal(entry?.offKit, true);
  assert.equal(entry?.id, id);
});

test('an undone step leaves the change list, and its redo puts the same line back', async () => {
  const { store, history, tick } = setup([applied(), applied(), applied(), applied()]);
  await history.apply(gesture(gap('13px', '8px')));
  const [line] = store.get().changes;
  assert.equal(store.get().changes.length, 1);
  tick(5_000);
  await history.undo();
  // Nothing differs from the saved version now: no line, so every count says none.
  assert.deepEqual(store.get().changes, []);
  tick(5_000);
  await history.redo();
  // The line is the step's own again (its label and its values), as the newest of the list.
  assert.deepEqual(store.get().changes, [{ ...line, at: 11_000 }]);
  await history.undo();
  assert.deepEqual(store.get().changes, []);
});

test('an undo takes out its own step and leaves the lines of the other steps', async () => {
  const { store, history } = setup([applied(), applied(), applied()]);
  await history.apply(gesture(variant(CARD), 'Set variant'));
  await history.apply({ ...gesture(gap('13px', '8px')), flash: true });
  const claude = {
    by: 'claude',
    id: null,
    label: 'Claude',
    files: [SCSS],
    offKit: false,
    at: 2_000,
  } as const;
  store.set({ changes: [...store.get().changes, { ...claude, files: [...claude.files] }] });
  await history.undo();
  assert.deepEqual(
    store.get().changes.map((change) => change.label),
    ['Set variant', 'Claude'],
  );
});

test('edits of one property within 800 ms are one undo step', async () => {
  const { store, history, requests, tick } = setup([applied(), applied(), applied()]);
  await history.apply(gesture(gap('9px', '8px')));
  tick(GROUP_MS - 1);
  await history.apply(gesture(gap('10px', '9px')));
  tick(100);
  await history.apply(gesture(gap('11px', '10px')));
  assert.equal(store.get().undo.length, 1);
  assert.equal(store.get().changes.length, 1);
  const [step] = store.get().undo;
  assert.deepEqual(step?.ops, [gap('11px', '8px')]);
  await history.undo();
  assert.deepEqual(requests[3]?.ops, [gap('8px', '11px')]);
});

test('a grouped stepper drag is undone by the client inverse, not the first answer inverse', async () => {
  const { store, history, requests, tick } = setup([
    applied(false, { inverse: [gap('8px', '9px')] }),
    applied(false, { inverse: [gap('9px', '10px')] }),
    applied(),
  ]);
  await history.apply(gesture(gap('9px', '8px')));
  tick(100);
  await history.apply(gesture(gap('10px', '9px')));
  assert.equal(store.get().undo.length, 1);
  assert.deepEqual(store.get().undo[0]?.undoOps, [gap('8px', '10px')]);
  await history.undo();
  assert.deepEqual(requests[2]?.ops, [gap('8px', '10px')]);
});

test('a structural step is never grouped with a stepper drag', async () => {
  const { store, history, tick } = setup([
    applied(),
    applied(false, { inverse: [hunk('a', 'b')] }),
  ]);
  await history.apply({ ops: [move, gap('9px', '8px')], label: 'Move' });
  tick(100);
  await history.apply(gesture(gap('10px', '9px')));
  assert.equal(store.get().undo.length, 2);
});

test('a pause longer than 800 ms starts a new undo step', async () => {
  const { store, history, tick } = setup([applied(), applied()]);
  await history.apply(gesture(gap('9px', '8px')));
  tick(GROUP_MS + 1);
  await history.apply(gesture(gap('10px', '9px')));
  assert.equal(store.get().undo.length, 2);
});

test('another property is never grouped', async () => {
  const { store, history } = setup([applied(), applied()]);
  await history.apply(gesture(gap('9px', '8px')));
  const padding: EditOp = { ...gap('4px', '2px'), property: 'padding' };
  await history.apply(gesture(padding));
  assert.equal(store.get().undo.length, 2);
});

test('a step that created the rule keeps newRule when grouped, so undo drops the rule', async () => {
  const { store, history } = setup([applied(), applied()]);
  await history.apply(gesture(gap('9px', null, true)));
  await history.apply(gesture(gap('10px', '9px')));
  const [step] = store.get().undo;
  assert.deepEqual(step?.ops, [gap('10px', null, true)]);
  const undone = clientInverse(step?.ops ?? []) ?? [];
  assert.equal(undone[0]?.op === 'removeStyle' && undone[0].dropRule, true);
});

test('a conflict on undo offers the choice and keeps both stacks', async () => {
  const { store, history, sent } = setup([applied(), conflictAnswer()]);
  await history.apply(gesture(gap('13px', '8px')));
  await history.undo();
  assert.equal(store.get().conflict?.outcome.reason, 'changed');
  assert.equal(store.get().undo.length, 1);
  assert.equal(store.get().redo.length, 0);
  assert.equal(sent.at(-1)?.type, 'unpreview');
});

test('keep mine sends the same ops with force and the conflict etag', async () => {
  const { store, history, requests } = setup([applied(), conflictAnswer(), applied()]);
  const op = gap('13px', '8px');
  await history.apply(gesture(op));
  await history.undo();
  await history.keepMine();
  const forced = requests[2];
  assert.equal(forced?.force, true);
  assert.deepEqual(forced?.ops, [serverInverse(op)]);
  assert.equal(forced?.etags[TSX], '"theirs"');
  assert.equal(store.get().conflict, null);
  assert.equal(store.get().undo.length, 0);
  assert.equal(store.get().redo.length, 1);
});

test('a version a skill still writes keeps the change back until Edit anyway sends it again', async () => {
  const writing: Answer<EditOutcome> = { ok: false, status: 409, code: 'DRAFT_WRITING' };
  const { store, history, requests } = setup([writing, applied()]);
  const op = gap('13px', '8px');
  await history.apply(gesture(op));
  assert.equal(store.get().failed?.code, 'DRAFT_WRITING');
  assert.equal(store.get().undo.length, 0);
  await history.editAnyway();
  assert.equal(requests[0]?.anyway, undefined);
  assert.equal(requests[1]?.anyway, true);
  assert.deepEqual(requests[1]?.ops, [op]);
  assert.equal(store.get().failed, null);
  assert.equal(store.get().undo.length, 1);
  // Only that refusal is answered by it: another failure sends nothing again.
  await history.editAnyway();
  assert.equal(requests.length, 2);
});

test('keep theirs on an undo drops the gesture and takes their etag', async () => {
  const { store, history, requests } = setup([applied(), conflictAnswer()]);
  await history.apply(gesture(gap('13px', '8px')));
  await history.undo();
  history.keepTheirs();
  assert.equal(store.get().conflict, null);
  assert.equal(store.get().undo.length, 0);
  assert.equal(store.get().redo.length, 0);
  assert.equal(store.get().etags[TSX], '"theirs"');
  assert.equal(requests.length, 2);
});

test('keep theirs on the undo of a move gives the steps under it the move renames', async () => {
  const { store, history } = setup([
    applied(),
    applied(false, { inverse: [hunk('b', 'a')], renames: swap }),
    conflictAnswer(),
  ]);
  await history.apply(gesture(variant(id), 'Set variant'));
  await history.apply({ ops: [move], label: 'Move' });
  await history.undo();
  history.keepTheirs();
  assert.equal(store.get().undo.length, 1);
  const [first] = store.get().undo[0]?.ops ?? [];
  assert.equal(first ? elementOf(first) : null, CARD);
});

test('keep theirs on a fresh edit leaves the stacks as they were', async () => {
  const { store, history } = setup([conflictAnswer('gone')]);
  await history.apply(gesture(gap('13px', '8px')));
  history.keepTheirs();
  assert.equal(store.get().undo.length, 0);
  assert.equal(store.get().etags[TSX], '"theirs"');
});

test('a refused edit shows its reason and takes the preview back', async () => {
  const { store, history, sent } = setup([
    {
      ok: true,
      status: 200,
      body: { outcome: 'refused', version: 1, refusals: [{ index: 0, reason: 'computed' }] },
    },
  ]);
  await history.apply(gesture(gap('13px', '8px')));
  assert.equal(store.get().refused?.reason, 'computed');
  assert.equal(store.get().undo.length, 0);
  assert.equal(sent.at(-1)?.type, 'unpreview');
});

test('a lost request takes the preview back and keeps the stacks', async () => {
  const { store, history, sent } = setup([applied()]);
  await history.apply(gesture(gap('13px', '8px')));
  const answer = await history.apply(gesture({ ...gap('4px', '2px'), property: 'padding' }));
  assert.equal(answer, null);
  assert.equal(store.get().undo.length, 1);
  assert.equal(store.get().busy, false);
  assert.equal(sent.at(-1)?.type, 'unpreview');
});

test('a drop the studio did not take is put back in the frame: refused, in conflict or lost, never applied', async () => {
  const dropBacks = (sent: EditStudioBody[]): number =>
    sent.filter((body) => body.type === 'drop-back').length;
  const refused: Answer<EditOutcome> = {
    ok: true,
    status: 200,
    body: { outcome: 'refused', version: 1, refusals: [{ index: 0, reason: 'computed' }] },
  };
  const cases: [string, Answer<EditOutcome>, number][] = [
    ['applied', applied(), 0],
    ['refused', refused, 1],
    ['conflict', conflictAnswer(), 1],
    ['failed', { ok: false, status: 500, code: null }, 1],
  ];
  for (const [name, answer, count] of cases) {
    const { history, sent } = setup([answer]);
    await history.apply({ ops: [move], label: 'Move' });
    assert.equal(dropBacks(sent), count, name);
  }
  // No answer at all, as a lost request.
  const { history, sent } = setup([]);
  await history.apply({ ops: [move], label: 'Move' });
  assert.equal(dropBacks(sent), 1, 'no answer');
});

test('a failed save keeps the stacks and the change list, says so, and the next answer clears it', async () => {
  const failure: Answer<EditOutcome> = { ok: false, status: 500, code: null };
  const { store, history } = setup([applied(), failure, failure, applied()]);
  await history.apply(gesture(gap('13px', '8px')));
  const { undo, redo, changes } = store.get();
  assert.equal(store.get().failed, null);
  await history.undo();
  assert.equal(store.get().undo, undo);
  assert.equal(store.get().redo, redo);
  assert.equal(store.get().changes, changes);
  assert.equal(store.get().failed?.kind, 'undo');
  assert.equal(store.get().failed?.status, 500);
  await history.apply(gesture({ ...gap('4px', '2px'), property: 'padding' }));
  assert.equal(store.get().failed?.kind, 'apply');
  assert.equal(store.get().undo, undo);
  assert.equal(store.get().busy, false);
  await history.undo();
  assert.equal(store.get().failed, null);
  assert.equal(store.get().undo.length, 0);
  assert.equal(store.get().redo.length, 1);
});

test("the first edit of a session takes the server's start of it, which names the kept history", async () => {
  const startedAt = '2026-11-24T09:00:00.000Z';
  const { store, history } = setup([applied(true)], async () => ({
    ok: true,
    status: 200,
    body: {
      slug: 'demo',
      version: 2,
      session: { version: 2, startedAt },
      format: 'scss',
      etags: {},
      things: [],
      tokens: [],
    },
  }));
  await history.apply(gesture(gap('13px', '8px')));
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(store.get().edit?.session, { version: 2, startedAt });
});

test('a step keeps its own renames, so one read back after a reload undoes a move right', async () => {
  const { store: before, history: first } = setup([
    applied(false, { inverse: [hunk('b', 'a')], renames: swap }),
  ]);
  await first.apply({ ops: [move], label: 'Move' });
  assert.deepEqual(before.get().undo[0]?.renames, swap);
  const kept = readList(JSON.parse(JSON.stringify(before.get().undo)), readGesture) ?? [];
  assert.equal(kept.length, 1);
  // The page loaded again: the steps come from the kept history, the selection follows the move.
  const { store, history, requests } = setup([applied()]);
  store.set({ undo: kept, selection: [CARD] });
  await history.undo();
  assert.deepEqual(requests[0]?.ops, [hunk('b', 'a')]);
  assert.deepEqual(store.get().selection, [id]);
});

test('a kept step that no longer fits the file meets a conflict and stays on the stack', async () => {
  const { store, history } = setup([conflictAnswer()]);
  const step = readGesture(JSON.parse(JSON.stringify(gesture(gap('13px', '8px')))));
  assert.ok(step);
  store.set({ undo: [step] });
  await history.undo();
  assert.equal(store.get().conflict?.outcome.reason, 'changed');
  assert.equal(store.get().undo.length, 1);
  assert.equal(store.get().failed, null);
});

test('requests wait for each other', async () => {
  const { history, requests } = setup([applied(), applied()]);
  const first = history.apply(gesture(gap('9px', '8px')));
  const second = history.apply(gesture({ ...gap('4px', '2px'), property: 'padding' }));
  await Promise.all([first, second]);
  assert.equal(requests.length, 2);
  assert.equal(requests[0]?.ops[0]?.op, 'setStyle');
});

// Laying a variant out (plan 31, CC2): the copy on the board, then the variant's change on the
// copy's ids, which exist only after the first request.
const THING = 'board/Card1:div';
const COPY = `${THING}/Card`;
const copy: EditOp[] = [
  { op: 'addThing', name: 'Card1', x: 1400, y: 0, box: 320, card: 1280 },
  { op: 'insertElement', anchor: THING, place: 'first', source: '<Card />', from: TSX },
];
const change: EditOp[] = [variant(COPY)];
const uncopy: EditOp = { op: 'removeThing', name: 'Card1' };
const unchange = serverInverse(variant(COPY));
const layOut = (ops: EditOp[], join = false): Gesture =>
  join ? { ops, label: 'Lay out', join: true } : { ops, label: 'Lay out' };

test('two joined requests are one undo step: undone by one request, redone by both', async () => {
  const { store, history, requests } = setup([
    applied(false, { inverse: [uncopy], created: [THING, COPY] }),
    applied(false, { inverse: [unchange] }),
    applied(false, { inverse: [hunk('a', 'b')] }),
    applied(false, { inverse: [uncopy] }),
    applied(false, { inverse: [unchange] }),
    applied(),
  ]);
  await history.apply(layOut(copy));
  await history.apply(layOut(change, true));
  assert.equal(store.get().undo.length, 1);
  assert.deepEqual(store.get().undo[0]?.parts, [copy, change]);
  assert.equal(store.get().changes.length, 1);
  await history.undo();
  assert.deepEqual(requests[2]?.ops, [unchange, uncopy]);
  assert.deepEqual(store.get().changes, []);
  await history.redo();
  // Each part is its own request again: the second names the elements the first makes.
  assert.deepEqual(requests[3]?.ops, copy);
  assert.deepEqual(requests[4]?.ops, change);
  assert.equal(store.get().undo.length, 1);
  assert.equal(store.get().redo.length, 0);
  assert.equal(store.get().changes.length, 1);
  await history.undo();
  assert.deepEqual(requests[5]?.ops, [unchange, uncopy]);
  assert.equal(requests.length, 6);
});

test('a join after an undo, a redo or a reload is a step of its own', async () => {
  const { store, history } = setup(Array.from({ length: 7 }, () => applied()));
  await history.apply(gesture(gap('9px', '8px')));
  await history.apply(gesture(variant(CARD), 'Set variant'));
  await history.undo();
  await history.apply(layOut(change, true));
  assert.equal(store.get().undo.length, 2);
  await history.undo();
  await history.redo();
  await history.apply(layOut([variant(id)], true));
  assert.equal(store.get().undo.length, 3);
  assert.ok(store.get().undo.every((step) => step.parts === undefined));
  // A step kept from before a reload: nothing was applied in this page yet.
  const { store: again, history: next } = setup([applied()]);
  again.set({ undo: [gesture(variant(CARD), 'Set variant')] });
  await next.apply(layOut(change, true));
  assert.equal(again.get().undo.length, 2);
});

test('a join after an edit of the person between its two requests is a step of its own', async () => {
  const { store, history } = setup([applied(), applied(), applied()]);
  await history.apply(layOut(copy));
  await history.apply(gesture(gap('9px', '8px')));
  await history.apply(layOut(change, true));
  assert.equal(store.get().undo.length, 3);
  assert.ok(store.get().undo.every((step) => step.parts === undefined));
});

test('a part of a redo that is not applied stops it, and keep mine joins it then', async () => {
  const { store, history, requests } = setup([
    applied(false, { inverse: [uncopy] }),
    applied(false, { inverse: [unchange] }),
    applied(false, { inverse: [hunk('a', 'b')] }),
    applied(false, { inverse: [uncopy] }),
    conflictAnswer(),
    applied(false, { inverse: [unchange] }),
  ]);
  await history.apply(layOut(copy));
  await history.apply(layOut(change, true));
  await history.undo();
  await history.redo();
  // The copy is back and is a step; its change waits for the choice.
  assert.equal(store.get().conflict?.outcome.reason, 'changed');
  assert.deepEqual(
    store.get().undo.map((step) => step.ops),
    [copy],
  );
  assert.equal(store.get().redo.length, 0);
  await history.keepMine();
  assert.deepEqual(requests[5]?.ops, change);
  assert.equal(requests[5]?.force, true);
  assert.equal(store.get().undo.length, 1);
  assert.deepEqual(store.get().undo[0]?.parts, [copy, change]);
});

test('a joined step kept across a reload is still redone by its parts', async () => {
  const { store: before, history: first } = setup([
    applied(false, { inverse: [uncopy] }),
    applied(false, { inverse: [unchange] }),
  ]);
  await first.apply(layOut(copy));
  await first.apply(layOut(change, true));
  const kept = readList(JSON.parse(JSON.stringify(before.get().undo)), readGesture) ?? [];
  assert.deepEqual(kept[0]?.parts, [copy, change]);
  const { store, history, requests } = setup([
    applied(false, { inverse: [hunk('a', 'b')] }),
    applied(),
    applied(),
  ]);
  store.set({ undo: kept });
  await history.undo();
  await history.redo();
  assert.deepEqual(
    requests.map((request) => request.ops),
    [[unchange, uncopy], copy, change],
  );
});

test('an undo of given ops undoes only the step that sent them, and only while it is on top', async () => {
  const structural = () => applied(false, { inverse: [hunk('b', 'a')] });
  const { store, history, requests } = setup([structural(), applied()]);
  const carry: EditOp[] = [move];
  await history.apply({ ops: carry, label: 'Take out' });
  assert.equal(await history.undo([move]), false, 'the same ops, but not the ones that step sent');
  assert.equal(await history.undo(carry), true);
  assert.deepEqual(
    requests.map((request) => request.ops),
    [carry, [hunk('b', 'a')]],
  );
  assert.equal(store.get().undo.length, 0);
  // A step the person made after the carry: the carry is never undone for them.
  const later = setup([structural(), applied()]);
  await later.history.apply({ ops: carry, label: 'Take out' });
  await later.history.apply(gesture(gap('13px', '8px')));
  assert.equal(await later.history.undo(carry), false);
  assert.equal(later.requests.length, 2);
  assert.equal(later.store.get().undo.length, 2);
});

test('a step that wrote only the board file notes nothing applied: no code to check or read again', async () => {
  const board = { etags: { 'board/things.json': '"placed"' } };
  const { store, history, flashed } = setup([
    applied(),
    applied(false, board),
    applied(false, board),
  ]);
  await history.apply(gesture(gap('13px', '8px')));
  const note = store.get().applied;
  assert.ok(note !== null);
  const place: EditOp = { op: 'placeThing', name: 'Quote', x: 40, y: 0 };
  await history.apply(gesture(place, 'Move Quote'));
  assert.equal(store.get().applied, note, 'the note of the code edit stays');
  assert.equal(store.get().busy, false);
  assert.equal(store.get().etags['board/things.json'], '"placed"');
  await history.undo();
  assert.equal(store.get().applied, note);
  assert.deepEqual(flashed, []);
});

test('a listener runs before an undo is queued, so the step it applies is the one undone', async () => {
  const { store, history, requests } = setup([applied(), applied(), applied()]);
  const late = variant(CARD);
  await history.apply(gesture(gap('13px', '8px')));
  // What is not written yet (a run of nudges) is written when the person undoes.
  history.onBack(() => void history.apply(gesture(late, 'Nudge')));
  await history.undo();
  assert.deepEqual(
    requests.map((request) => request.ops),
    [[gap('13px', '8px')], [late], [serverInverse(late)]],
  );
  const { undo, redo } = store.get();
  assert.deepEqual(
    [undo.map((step) => step.label), redo.map((step) => step.label)],
    [['Set gap'], ['Nudge']],
  );
});
