import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Conflict } from '../../../../../client/studio/edit/store.ts';
import { conflictChoice } from '../../../../../client/studio/edit/sync/conflict.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';

const FILE = 'board/things.json';
const conflictOf = (ops: EditOp[], reason: 'changed' | 'gone'): Conflict =>
  ({
    gesture: { ops, label: 'x' },
    outcome: {
      outcome: 'conflict',
      version: 2,
      index: 0,
      reason,
      file: FILE,
      text: '',
      etag: '"e"',
    },
  }) as unknown as Conflict;

test('an edit over a changed file can keep mine; a place that is gone cannot', () => {
  const placed: EditOp = { op: 'placeThing', name: 'Card1', x: 0, y: 0 };
  assert.deepEqual(conflictChoice(conflictOf([placed], 'changed')), {
    note: 'conflict.changed',
    mine: true,
  });
  assert.deepEqual(conflictChoice(conflictOf([placed], 'gone')), {
    note: 'conflict.gone',
    mine: false,
  });
});

test('an undo whose hunks meet a file someone changed offers only to keep theirs', () => {
  const hunks = { op: 'patch', file: FILE, hunks: [] } as unknown as EditOp;
  assert.deepEqual(conflictChoice(conflictOf([hunks], 'changed')), {
    note: 'conflict.stale',
    mine: false,
  });
});
