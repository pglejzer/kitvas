import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardRows } from '../../../../../client/studio/edit/board/board-layers.ts';

test('the Board group has one row a thing, the selected root marked', () => {
  const rows = boardRows(['Quote', 'Button'], ['board/Button:div']);
  assert.deepEqual(rows, [
    { id: 'board/Quote:div', name: 'Quote', selected: false },
    { id: 'board/Button:div', name: 'Button', selected: true },
  ]);
});

test('the search keeps the things whose name holds its words', () => {
  assert.deepEqual(
    boardRows(['Quote', 'Button'], [], ' but ').map((row) => row.name),
    ['Button'],
  );
  assert.equal(boardRows([], []).length, 0);
});
