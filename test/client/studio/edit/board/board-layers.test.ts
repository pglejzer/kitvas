import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardRows } from '../../../../../client/studio/edit/board/board-layers.ts';
import type { Structure } from '../../../../../src/studio/api/edit/structure-schemas.ts';

/** A structure of the elements `ids` name; a `!` before an id marks what its component returns. */
function structureOf(...ids: string[]): Structure {
  const elements = ids.map((marked) => {
    const id = marked.replace(/^!/, '');
    return { id, returned: marked !== id };
  });
  return { version: 2, folder: '/d', etags: {}, elements, sections: [] } as unknown as Structure;
}

const BOARD = structureOf(
  '!board/Quote:div',
  '!board/Button:div',
  'board/Grid1:div',
  '!board/Grid1:div.2',
  'board/Odd1:span',
);

test('the Board group has one row a thing, the selected root marked', () => {
  const rows = boardRows(['Quote', 'Button'], ['board/Button:div'], BOARD);
  assert.deepEqual(rows, [
    { id: 'board/Quote:div', name: 'Quote', selected: false },
    { id: 'board/Button:div', name: 'Button', selected: true },
  ]);
});

test('a row picks the root the structure names, not a spelled one', () => {
  // A carry brought a statement that holds a div above the return: the root is the second.
  assert.deepEqual(boardRows(['Grid1'], ['board/Grid1:div.2'], BOARD), [
    { id: 'board/Grid1:div.2', name: 'Grid1', selected: true },
  ]);
  assert.equal(boardRows(['Grid1'], ['board/Grid1:div'], BOARD)[0]?.selected, false);
});

test('a thing with no root to pick has no row', () => {
  const names = (structure: Structure | null): string[] =>
    boardRows(['Odd1', 'Quote'], [], structure).map((row) => row.name);
  assert.deepEqual(names(BOARD), ['Quote']);
  assert.deepEqual(names(null), []);
});

test('the search keeps the things whose name holds its words', () => {
  assert.deepEqual(
    boardRows(['Quote', 'Button'], [], BOARD, ' but ').map((row) => row.name),
    ['Button'],
  );
  assert.equal(boardRows([], [], BOARD).length, 0);
});
