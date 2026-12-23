import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shareAt, sizeByKey } from '../../../kits/kitvas-ui/tsx/layout/Splitter/split.ts';

const LIMITS = { min: 10, max: 90 };

test('an arrow along the split moves the line by 2, with Shift by 10', () => {
  assert.equal(sizeByKey(50, 'ArrowRight', false, 'row', LIMITS), 52);
  assert.equal(sizeByKey(50, 'ArrowLeft', true, 'row', LIMITS), 40);
  assert.equal(sizeByKey(50, 'ArrowDown', false, 'column', LIMITS), 52);
  assert.equal(sizeByKey(50, 'ArrowUp', true, 'column', LIMITS), 40);
});

test('an arrow across the split and any other key do nothing', () => {
  assert.equal(sizeByKey(50, 'ArrowDown', false, 'row', LIMITS), undefined);
  assert.equal(sizeByKey(50, 'ArrowLeft', false, 'column', LIMITS), undefined);
  assert.equal(sizeByKey(50, 'Enter', false, 'row', LIMITS), undefined);
});

test('Home and End go to the limits, and an arrow stops at them', () => {
  assert.equal(sizeByKey(50, 'Home', false, 'row', LIMITS), 10);
  assert.equal(sizeByKey(50, 'End', false, 'row', LIMITS), 90);
  assert.equal(sizeByKey(89, 'ArrowRight', false, 'row', LIMITS), 90);
  assert.equal(sizeByKey(15, 'ArrowLeft', true, 'row', LIMITS), 10);
});

test('the pointer gives the share of the box before it, to a tenth, inside the limits', () => {
  assert.equal(shareAt(300, 100, 800, LIMITS), 25);
  assert.equal(shareAt(367, 100, 800, LIMITS), 33.4);
  assert.equal(shareAt(20, 100, 800, LIMITS), 10);
  assert.equal(shareAt(2000, 100, 800, LIMITS), 90);
});
