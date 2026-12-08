import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Answer } from '../../../../../client/studio/edit/api.ts';
import { elementOf, type Gesture } from '../../../../../client/studio/edit/store.ts';
import { inverse as serverInverse } from '../../../../../src/edit/index.ts';
import type { EditOutcome } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import {
  applied,
  CARD,
  conflictAnswer,
  gap,
  gesture,
  hunk,
  id,
  move,
  setup,
  swap,
  TSX,
  variant,
} from './history-setup.ts';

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

test('a carry refused while a skill writes is sent again as it was by Edit anyway', async () => {
  const writing: Answer<EditOutcome> = { ok: false, status: 409, code: 'DRAFT_WRITING' };
  const { store, history, requests } = setup([writing, applied()]);
  const carry: Gesture = {
    label: 'Carry',
    ops: [{ op: 'file', file: 'board/things.json', text: '{}', before: null }],
  };
  await history.apply(carry);
  assert.equal(store.get().failed?.code, 'DRAFT_WRITING');
  await history.editAnyway();
  assert.equal(requests[1]?.anyway, true);
  assert.deepEqual(requests[1]?.ops, carry.ops);
  assert.equal(store.get().failed, null);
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
