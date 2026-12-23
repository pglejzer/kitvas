import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  edgePull,
  moveItem,
  placeOf,
  spotAt,
  spotByKey,
  spotOf,
} from '../../../kits/kitvas-ui/tsx/layout/Kanban/board.ts';

const COLUMNS = ['todo', 'doing', 'done'];
const ITEMS = [
  { id: 'brief', column: 'todo' },
  { id: 'menu', column: 'doing' },
  { id: 'photos', column: 'todo' },
  { id: 'prices', column: 'todo' },
  { id: 'map', column: 'doing' },
];
const BRIEF = { id: 'brief', column: 'todo' };
const PHOTOS = { id: 'photos', column: 'todo' };
const PRICES = { id: 'prices', column: 'todo' };

const inColumn = (items: { id: string; column: string }[], column: string) =>
  items.filter((item) => item.column === column).map((item) => item.id);

test('an item moves before another one, in its column or in another', () => {
  const across = moveItem(ITEMS, 'photos', 'doing', 'map');
  assert.deepEqual(inColumn(across, 'doing'), ['menu', 'photos', 'map']);
  assert.deepEqual(inColumn(across, 'todo'), ['brief', 'prices']);
  assert.deepEqual(inColumn(moveItem(ITEMS, 'prices', 'todo', 'brief'), 'todo'), [
    'prices',
    'brief',
    'photos',
  ]);
});

test('with nothing to stand before, an item goes to the end of the column', () => {
  assert.deepEqual(inColumn(moveItem(ITEMS, 'brief', 'todo', null), 'todo'), [
    'photos',
    'prices',
    'brief',
  ]);
  assert.deepEqual(inColumn(moveItem(ITEMS, 'brief', 'done', null), 'done'), ['brief']);
});

test('the given items stay as they were, and an unknown id changes nothing', () => {
  moveItem(ITEMS, 'brief', 'done', null);
  assert.equal(ITEMS[0]?.column, 'todo');
  assert.deepEqual(moveItem(ITEMS, 'gone', 'done', null), ITEMS);
});

test('the spot of an item is before the next one of its column', () => {
  assert.deepEqual(spotOf(ITEMS, BRIEF), { column: 'todo', before: 'photos' });
  assert.deepEqual(spotOf(ITEMS, PRICES), { column: 'todo', before: null });
});

test('the place counts the item where it would land', () => {
  assert.deepEqual(placeOf(ITEMS, 'photos', { column: 'todo', before: 'prices' }), {
    place: 2,
    count: 3,
  });
  assert.deepEqual(placeOf(ITEMS, 'photos', { column: 'doing', before: null }), {
    place: 3,
    count: 3,
  });
  assert.deepEqual(placeOf(ITEMS, 'photos', { column: 'done', before: null }), {
    place: 1,
    count: 1,
  });
});

const step = (item: { id: string; column: string }, key: string) =>
  spotByKey(ITEMS, COLUMNS, item.id, spotOf(ITEMS, item), key);

test('Up and Down move a card by one place and stop at the ends', () => {
  assert.deepEqual(step(PHOTOS, 'ArrowUp'), { column: 'todo', before: 'brief' });
  assert.deepEqual(step(PHOTOS, 'ArrowDown'), { column: 'todo', before: null });
  assert.deepEqual(step(BRIEF, 'ArrowUp'), { column: 'todo', before: 'photos' });
  assert.deepEqual(step(PRICES, 'ArrowDown'), { column: 'todo', before: null });
});

test('Left and Right move a card to the next column at the same height', () => {
  assert.deepEqual(step(PHOTOS, 'ArrowRight'), { column: 'doing', before: 'map' });
  assert.deepEqual(step(PRICES, 'ArrowRight'), { column: 'doing', before: null });
  assert.deepEqual(step(BRIEF, 'ArrowLeft'), { column: 'todo', before: 'photos' });
  assert.deepEqual(
    spotByKey(ITEMS, COLUMNS, 'map', { column: 'doing', before: null }, 'ArrowRight'),
    { column: 'done', before: null },
  );
  assert.equal(step(BRIEF, 'Enter'), undefined);
});

const BOXES = [
  {
    id: 'todo',
    left: 0,
    right: 240,
    cards: [
      { id: 'brief', middle: 100 },
      { id: 'photos', middle: 200 },
    ],
  },
  { id: 'doing', left: 240, right: 480, cards: [] },
];

test('under the pointer a card lands before the first one whose middle is lower', () => {
  assert.deepEqual(spotAt(BOXES, 30, 60), { column: 'todo', before: 'brief' });
  assert.deepEqual(spotAt(BOXES, 30, 150), { column: 'todo', before: 'photos' });
  assert.deepEqual(spotAt(BOXES, 30, 400), { column: 'todo', before: null });
  assert.deepEqual(spotAt(BOXES, 300, 60), { column: 'doing', before: null });
});

test('beside the board the nearest column takes the card', () => {
  assert.deepEqual(spotAt(BOXES, -90, 60), { column: 'todo', before: 'brief' });
  assert.deepEqual(spotAt(BOXES, 900, 60), { column: 'doing', before: null });
});

test('near an edge the box is pulled that way, faster the nearer', () => {
  assert.equal(edgePull(300, 0, 600), 0);
  assert.equal(edgePull(24, 0, 600), -6);
  assert.equal(edgePull(576, 0, 600), 6);
  assert.equal(edgePull(-200, 0, 600), -12);
  assert.equal(edgePull(900, 0, 600), 12);
});
