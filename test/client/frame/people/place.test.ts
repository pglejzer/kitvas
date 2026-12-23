// Where a pointer, its name and a tab go so the overlay never makes the page wider or longer.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  flipsOf,
  placeInBox,
  placePointer,
  placeTab,
} from '../../../../client/frame/people/place.ts';

const page = { width: 1000, height: 2000 };
const pill = { width: 60, height: 21 };

test('a pointer in the middle of the page is where it is, its name right under it', () => {
  const at = { x: 100, y: 100 };
  assert.deepEqual(placePointer(at, false, page, 1), at);
  assert.deepEqual(flipsOf(at, false, pill, page, 1), { left: false, up: false });
});

test('a share of a box is a place in the page', () => {
  const box = { left: 20, top: 100, width: 200, height: 40 };
  assert.deepEqual(placeInBox(box, { x: 0, y: 1 }), { x: 20, y: 140 });
  assert.deepEqual(placeInBox(box, { x: 0.5, y: 0.25 }), { x: 120, y: 110 });
});

test('at the right edge the name stands left of the arrow', () => {
  assert.equal(flipsOf({ x: 960, y: 100 }, false, pill, page, 1).left, true);
  // At a half zoom the pill is twice as large in the page's pixels.
  assert.equal(flipsOf({ x: 900, y: 100 }, false, pill, page, 2).left, true);
  assert.equal(flipsOf({ x: 900, y: 100 }, false, pill, page, 1).left, false);
});

test('at the bottom the name stands above the arrow', () => {
  assert.equal(flipsOf({ x: 100, y: 1980 }, false, pill, page, 1).up, true);
  assert.equal(flipsOf({ x: 100, y: 1970 }, true, pill, page, 1).up, false);
});

test('the arrow and the dot stop at the edges of the page', () => {
  assert.deepEqual(placePointer({ x: 5000, y: 5000 }, false, page, 1), { x: 983, y: 1981 });
  assert.deepEqual(placePointer({ x: 5000, y: 5000 }, true, page, 2), { x: 980, y: 1980 });
});

test('a tab stands over the corner and stays inside the page', () => {
  const ring = { left: 980, top: 100, width: 10, height: 10 };
  const row = { width: 80, height: 18 };
  assert.deepEqual(placeTab(ring, row, page.width, 1), { left: 920, top: 82 });
  assert.deepEqual(placeTab(ring, row, page.width, 2), { left: 840, top: 64 });
});

test('with no room above, a tab stands inside the outline', () => {
  const ring = { left: 20, top: 5, width: 100, height: 40 };
  assert.deepEqual(placeTab(ring, { width: 50, height: 18 }, page.width, 1), { left: 20, top: 5 });
});
