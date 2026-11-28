import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowOf, withGap } from '../../../../../client/studio/board/arrange/row.ts';

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });

test('boxes side by side are a row across, in left order', () => {
  const boxes = new Map([
    ['c', box(300, 10, 100, 50)],
    ['a', box(0, 0, 100, 50)],
    ['b', box(130, 20, 100, 50)],
  ]);
  assert.deepEqual(rowOf(boxes), { axis: 'x', order: ['a', 'b', 'c'], gaps: [30, 70] });
});

test('boxes one above the other are a column', () => {
  const boxes = new Map([
    ['a', box(0, 0, 100, 50)],
    ['b', box(20, 80, 100, 50)],
    ['c', box(10, 150, 100, 50)],
  ]);
  assert.deepEqual(rowOf(boxes), { axis: 'y', order: ['a', 'b', 'c'], gaps: [30, 20] });
});

test('boxes that overlap, stand apart on both axes or are alone are no row', () => {
  const overlapping = new Map([
    ['a', box(0, 0, 100, 50)],
    ['b', box(50, 20, 100, 50)],
  ]);
  assert.equal(rowOf(overlapping), null);
  const diagonal = new Map([
    ['a', box(0, 0, 50, 50)],
    ['b', box(100, 100, 50, 50)],
  ]);
  assert.equal(rowOf(diagonal), null);
  assert.equal(rowOf(new Map([['a', box(0, 0, 50, 50)]])), null);
  // One box in the middle that overlaps the next breaks the row.
  const broken = new Map([
    ['a', box(0, 0, 100, 50)],
    ['b', box(130, 0, 100, 50)],
    ['c', box(200, 0, 100, 50)],
  ]);
  assert.equal(rowOf(broken), null);
});

test('a row with a new gap keeps its first box and spaces the rest', () => {
  const boxes = new Map([
    ['a', box(10, 5, 100, 50)],
    ['b', box(150, 20, 60, 50)],
    ['c', box(300, 0, 40, 50)],
  ]);
  const row = rowOf(boxes);
  assert.ok(row);
  assert.deepEqual(
    [...withGap(row, boxes, 24)],
    [
      ['a', { x: 10, y: 5 }],
      ['b', { x: 134, y: 20 }],
      ['c', { x: 218, y: 0 }],
    ],
  );
});

test('a column with a new gap moves down only', () => {
  const boxes = new Map([
    ['a', box(0, 0, 100, 50)],
    ['b', box(20, 80, 100, 40)],
  ]);
  const row = rowOf(boxes);
  assert.ok(row);
  assert.deepEqual(
    [...withGap(row, boxes, 16)],
    [
      ['a', { x: 0, y: 0 }],
      ['b', { x: 20, y: 66 }],
    ],
  );
});
