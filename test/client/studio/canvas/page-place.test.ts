import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  clampToView,
  toPageBox,
  toPagePoint,
} from '../../../../client/studio/canvas/page-place.ts';

test('a point in the frame maps to page pixels through the corner and the zoom', () => {
  assert.deepEqual(toPagePoint({ left: 100, top: 50 }, 1, { x: 10, y: 20 }), { x: 110, y: 70 });
  assert.deepEqual(toPagePoint({ left: 100, top: 50 }, 0.5, { x: 10, y: 20 }), { x: 105, y: 60 });
  assert.deepEqual(toPagePoint({ left: 0, top: 0 }, 2, { x: 10, y: 20 }), { x: 20, y: 40 });
});

test('a box is moved back into the view when it would stick out', () => {
  const size = { width: 200, height: 300 };
  const view = { width: 1000, height: 800 };
  assert.deepEqual(clampToView({ x: 100, y: 100 }, size, view), { x: 100, y: 100 });
  assert.deepEqual(clampToView({ x: 950, y: 700 }, size, view), { x: 800, y: 500 });
  assert.deepEqual(clampToView({ x: -5, y: -5 }, size, view), { x: 0, y: 0 });
});

test('a box in the frame becomes a box on the page: the corner moves, the size scales', () => {
  const box = { x: 10, y: 20, width: 40, height: 60 };
  assert.deepEqual(toPageBox({ left: 100, top: 50 }, 0.5, box), {
    x: 105,
    y: 60,
    width: 20,
    height: 30,
  });
});
