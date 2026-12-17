import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addThing,
  boardText,
  EMPTY_BOARD,
  parseBoard,
  placeThing,
  readBoard,
  rehome,
  removeThing,
  renameHomes,
  thingFiles,
  thingScss,
  thingTsx,
  unmarkThing,
} from '../../../src/drafts/domain/board.ts';
import {
  type Board,
  type HomeGap,
  MAX_EXPRESSION,
  MAX_READ_TEXT,
  MAX_READS,
  MAX_RECORDS,
  MAX_THINGS,
  type Thing,
} from '../../../src/shared/index.ts';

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

test('home, variant and fit read back, are kept by add and place, and a bad one is unreadable', () => {
  const marked: Thing = {
    ...QUOTE,
    home: { anchor: 'sections/Hero:section/h1', place: 'after' },
    variant: { request: 'r1', index: 2 },
    fit: true,
  };
  const board: Board = { schemaVersion: 1, things: [marked] };
  assert.deepEqual(readBoard(board), board);
  assert.deepEqual(addThing(EMPTY_BOARD, marked), board);
  assert.deepEqual(placeThing(board, 'Quote', 5, 6)?.things, [{ ...marked, x: 5, y: 6 }]);
  const bad = { ...marked, home: { anchor: 'a', place: 'beside' } };
  assert.deepEqual(readBoard({ schemaVersion: 1, things: [bad] }), EMPTY_BOARD);
  // The copy of the lists its element stood in (plan 31): a place in each, read back as it is.
  const listed: Thing = { ...QUOTE, home: { anchor: 'a', place: 'first', path: [2, 0] } };
  assert.deepEqual(readBoard({ schemaVersion: 1, things: [listed] }).things, [listed]);
  const negative = { ...QUOTE, home: { anchor: 'a', place: 'first', path: [-1] } };
  assert.deepEqual(readBoard({ schemaVersion: 1, things: [negative] }), EMPTY_BOARD);
  assert.deepEqual(
    readBoard({ schemaVersion: 1, things: [{ ...QUOTE, fit: false }] }),
    EMPTY_BOARD,
  );
});

test('a home keeps the whitespace its element left with, on one side, and only whitespace', () => {
  const home = { anchor: 'a', place: 'after' } as const;
  const gaps: HomeGap[] = [{ before: '\r\n\r\n\t\t' }, { after: ' ' }];
  for (const gap of gaps) {
    const spaced: Thing = { ...QUOTE, home: { ...home, gap } };
    assert.deepEqual(readBoard({ schemaVersion: 1, things: [spaced] }).things, [spaced]);
  }
  for (const gap of [{ before: '' }, { after: ' x ' }, { before: ' ', after: ' ' }, {}, ' ']) {
    const bad = { ...QUOTE, home: { ...home, gap } };
    const where = JSON.stringify(gap);
    assert.deepEqual(readBoard({ schemaVersion: 1, things: [bad] }), EMPTY_BOARD, where);
  }
});

test("a home keeps the names its page's kit import held, and only names", () => {
  const home = { anchor: 'a', place: 'after' } as const;
  const named: Thing = { ...QUOTE, home: { ...home, imported: ['Text', 'Select', '$x_1'] } };
  assert.deepEqual(readBoard({ schemaVersion: 1, things: [named] }).things, [named]);
  const many = Array.from({ length: 101 }, (_, at) => `N${at}`);
  for (const imported of [[], ['a b'], ["x'"], [1], 'Text', many]) {
    const bad = { ...QUOTE, home: { ...home, imported } };
    const where = JSON.stringify(imported).slice(0, 40);
    assert.deepEqual(readBoard({ schemaVersion: 1, things: [bad] }), EMPTY_BOARD, where);
  }
});

test('an origin reads back with its literals, and a bad one is unreadable', () => {
  const origin = {
    id: 'sections/Roster:section/ul/li',
    reads: [
      { element: 0, slot: 'size', expression: 'dense ? 24 : 32', value: 24 },
      { element: 1, slot: 0, expression: 'member.role', value: 'Lead' },
      { element: 0, slot: 'hidden', expression: 'member.away', value: null },
    ],
  };
  const copied: Thing = { ...QUOTE, origin };
  assert.deepEqual(readBoard({ schemaVersion: 1, things: [copied] }).things, [copied]);
  const read = origin.reads[0];
  for (const bad of [
    { ...origin, id: '' },
    { ...origin, extra: 1 },
    { id: origin.id },
    { ...origin, reads: [{ ...read, element: -1 }] },
    { ...origin, reads: [{ ...read, slot: 'a b' }] },
    { ...origin, reads: [{ ...read, slot: '...abc' }] },
    { ...origin, reads: [{ ...read, expression: '' }] },
    { ...origin, reads: [{ ...read, expression: 'x'.repeat(MAX_EXPRESSION + 1) }] },
    { ...origin, reads: [{ ...read, value: 'x'.repeat(MAX_READ_TEXT + 1) }] },
    { ...origin, reads: [{ ...read, value: Number.POSITIVE_INFINITY }] },
    { ...origin, reads: [{ ...read, value: {} }] },
    { ...origin, reads: Array.from({ length: MAX_RECORDS + 1 }, () => read) },
  ]) {
    const where = JSON.stringify(bad).slice(0, 80);
    const things = [{ ...QUOTE, origin: bad }];
    assert.deepEqual(readBoard({ schemaVersion: 1, things }), EMPTY_BOARD, where);
  }
});

// Failed while the board held at most 2000 characters of an expression and 400 literals, fewer
// than a carry writes: a board file over them read as the empty board.
test('an origin holds what a carry writes: a long expression, a spread, more literals than the frame reads', () => {
  const read = { element: 0, slot: 'size', expression: 'dense ? 24 : 32', value: 24 };
  const id = 'sections/Roster:section/ul/li';
  const long = { ...read, expression: `{${'x'.repeat(3000)}}` };
  // A copy is read from its file, of any length: a place of it may outgrow an op's source.
  const longer = { ...read, element: 30_000, expression: `{${'x'.repeat(30_000)}}` };
  const spread = { ...read, slot: '...0', expression: '{...p}', value: { fields: { size: 24 } } };
  const many = Array.from({ length: MAX_READS + 1 }, () => read);
  for (const reads of [[long], [longer], [spread], many]) {
    const copied: Thing = { ...QUOTE, origin: { id, reads } };
    const where = JSON.stringify(reads).slice(0, 80);
    assert.deepEqual(readBoard({ schemaVersion: 1, things: [copied] }).things, [copied], where);
  }
});

test('a held element reads back, and an empty or overlong one is unreadable', () => {
  const standing: Thing = { ...QUOTE, held: 'board/Quote:div/Shelf/Badge' };
  assert.deepEqual(readBoard({ schemaVersion: 1, things: [standing] }).things, [standing]);
  assert.deepEqual(parseBoard(boardText({ schemaVersion: 1, things: [standing] })).things, [
    standing,
  ]);
  for (const held of ['', 'x'.repeat(201), 3]) {
    const things = [{ ...QUOTE, held }];
    assert.deepEqual(readBoard({ schemaVersion: 1, things }), EMPTY_BOARD, String(held));
  }
});

test('renameHomes maps the held element as it maps a home anchor', () => {
  const standing: Thing = { ...QUOTE, held: 'board/Quote:div/Shelf/Badge' };
  const board: Board = { schemaVersion: 1, things: [standing] };
  assert.deepEqual(
    renameHomes(board, { 'board/Quote:div/Shelf/Badge': 'board/Quote:div/Shelf/Badge.2' })?.things,
    [{ ...standing, held: 'board/Quote:div/Shelf/Badge.2' }],
  );
});

test('renameHomes maps a home anchor and an origin id, and is null when neither is renamed', () => {
  const homed: Thing = { ...QUOTE, home: { anchor: 'old/a', place: 'after' } };
  const copied: Thing = { ...QUOTE, name: 'Badge', origin: { id: 'old/b', reads: [] } };
  const board: Board = { schemaVersion: 1, things: [homed, copied] };
  assert.deepEqual(renameHomes(board, { 'old/a': 'new/a', 'old/b': 'new/b' })?.things, [
    { ...homed, home: { anchor: 'new/a', place: 'after' } },
    { ...copied, origin: { id: 'new/b', reads: [] } },
  ]);
  assert.deepEqual(renameHomes(board, { 'old/b': 'new/b' })?.things, [
    homed,
    { ...copied, origin: { id: 'new/b', reads: [] } },
  ]);
  assert.equal(renameHomes(board, { 'old/c': 'new/c' }), null);
});

test('rehome gives a thing another home or none, and is null for a name the board lacks', () => {
  const homed = { ...QUOTE, home: { anchor: 'a', place: 'first' } } as const;
  const board: Board = { schemaVersion: 1, things: [homed] };
  const kept = { anchor: 'a', place: 'last', gap: { before: ' ' } } as const;
  assert.deepEqual(rehome(board, 'Quote', kept)?.things, [{ ...QUOTE, home: kept }]);
  assert.deepEqual(rehome(board, 'Quote', null)?.things, [QUOTE]);
  assert.equal(rehome(board, 'Other', null), null);
});

test('unmarkThing drops only the variant mark and is null for a name the board lacks', () => {
  const home = { anchor: 'a', place: 'first' } as const;
  const board: Board = {
    schemaVersion: 1,
    things: [{ ...QUOTE, home, variant: { request: 'r1', index: 0 } }],
  };
  assert.deepEqual(unmarkThing(board, 'Quote')?.things, [{ ...QUOTE, home }]);
  assert.equal(unmarkThing(board, 'Other'), null);
});

test('placeThing and removeThing answer null for a name the board lacks', () => {
  const board: Board = { schemaVersion: 1, things: [QUOTE] };
  assert.deepEqual(placeThing(board, 'Quote', 5, 6)?.things, [{ ...QUOTE, x: 5, y: 6 }]);
  assert.equal(placeThing(board, 'Other', 5, 6), null);
  assert.deepEqual(removeThing(board, 'Quote'), EMPTY_BOARD);
  assert.equal(removeThing(board, 'Other'), null);
});
