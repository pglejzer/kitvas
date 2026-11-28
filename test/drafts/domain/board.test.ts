import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addThing,
  boardText,
  EMPTY_BOARD,
  parseBoard,
  placeThing,
  readBoard,
  removeThing,
  thingFiles,
  thingScss,
  thingTsx,
} from '../../../src/drafts/domain/board.ts';
import { type Board, MAX_THINGS, type Thing } from '../../../src/shared/index.ts';

const QUOTE: Thing = { name: 'Quote', x: 10, y: -20, box: 320, card: 1280 };

const boardOf = (count: number): Board => ({
  schemaVersion: 1,
  things: Array.from({ length: count }, (_, at) => ({ ...QUOTE, name: `Thing${at}` })),
});

test('anything unreadable is the empty board', () => {
  for (const value of [
    undefined,
    null,
    'x',
    { schemaVersion: 2, things: [] },
    { schemaVersion: 1, things: [{ ...QUOTE, name: 'quote' }] },
    { schemaVersion: 1, things: [{ ...QUOTE, x: 20_001 }] },
    { schemaVersion: 1, things: [{ ...QUOTE, x: 1.5 }] },
    { schemaVersion: 1, things: [{ ...QUOTE, box: 0 }] },
    { schemaVersion: 1, things: [QUOTE, { ...QUOTE, name: 'QUOTE' }] },
    { schemaVersion: 1, things: [QUOTE], extra: true },
    boardOf(MAX_THINGS + 1),
  ]) {
    assert.deepEqual(readBoard(value), EMPTY_BOARD, JSON.stringify(value));
  }
  assert.equal(parseBoard('{"schemaVersion":'), EMPTY_BOARD);
  assert.equal(parseBoard(undefined), EMPTY_BOARD);
});

test('a board that reads comes back as it is written', () => {
  const board: Board = { schemaVersion: 1, things: [QUOTE] };
  assert.deepEqual(readBoard(board), board);
  assert.deepEqual(parseBoard(boardText(board)), board);
  assert.equal(boardText(board).endsWith('}\n'), true);
});

test('a thing has its component and its sheet named from its name', () => {
  assert.deepEqual(thingFiles('PriceCard'), {
    tsx: 'src/tsx/board/PriceCard.tsx',
    scss: 'src/scss/board/price-card.scss',
  });
  assert.equal(
    thingTsx('PriceCard'),
    'export function PriceCard() {\n  return <div className="price-card"></div>;\n}\n',
  );
  assert.equal(thingScss('PriceCard'), '.price-card {\n}\n');
});

test('addThing adds one, refuses a taken name and the 31st', () => {
  const added = addThing(EMPTY_BOARD, QUOTE);
  assert.deepEqual(added, { schemaVersion: 1, things: [QUOTE] });
  const one: Board = { schemaVersion: 1, things: [QUOTE] };
  assert.equal(addThing(one, { ...QUOTE, x: 0 }), 'invalid');
  assert.equal(addThing(one, { ...QUOTE, name: 'QUOTE' }), 'invalid');
  assert.equal(addThing(EMPTY_BOARD, { ...QUOTE, name: 'quote' }), 'invalid');
  assert.equal(addThing(EMPTY_BOARD, { ...QUOTE, y: 20_001 }), 'invalid');
  const last = addThing(boardOf(MAX_THINGS - 1), QUOTE);
  assert.ok(typeof last !== 'string' && last.things.length === MAX_THINGS);
  assert.equal(addThing(boardOf(MAX_THINGS), QUOTE), 'board-full');
});

test('placeThing and removeThing answer null for a name the board lacks', () => {
  const board: Board = { schemaVersion: 1, things: [QUOTE] };
  assert.deepEqual(placeThing(board, 'Quote', 5, 6)?.things, [{ ...QUOTE, x: 5, y: 6 }]);
  assert.equal(placeThing(board, 'Other', 5, 6), null);
  assert.deepEqual(removeThing(board, 'Quote'), EMPTY_BOARD);
  assert.equal(removeThing(board, 'Other'), null);
});
