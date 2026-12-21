import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  across,
  anchorOf,
  areaClip,
  areaPath,
  barAt,
  barHeight,
  height,
  linePath,
  nearestPoint,
  rangeOf,
  safeId,
  scaleLines,
  shares,
  showsValue,
  spread,
} from '../../../kits/kitvas-ui/tsx/display/charts/chart.ts';

test('points stand evenly from the first edge to the last, and one point stands in the middle', () => {
  assert.equal(across(0, 5), 0);
  assert.equal(across(1, 5), 0.25);
  assert.equal(across(4, 5), 1);
  assert.equal(across(0, 1), 0.5);
});

test('a value stands between the lowest and the highest, and equal values stand in the middle', () => {
  assert.equal(height(5, 0, 10), 0.5);
  assert.equal(height(0, 0, 10), 0);
  assert.equal(height(3, 3, 3), 0.5);
});

test('a bar stands from the base at 0 to the highest, and zeros stand flat', () => {
  assert.equal(barHeight(5, 10), 0.5);
  assert.equal(barHeight(10, 10), 1);
  assert.equal(barHeight(0, 0), 0);
});

test('the scale has three lines: lowest, middle, highest', () => {
  assert.deepEqual(scaleLines(0, 10), [
    { at: 0, value: 0 },
    { at: 0.5, value: 5 },
    { at: 1, value: 10 },
  ]);
});

test('a level counts in the scale, and from still wins for the lowest', () => {
  assert.deepEqual(rangeOf([300, 500], undefined, undefined), { min: 300, max: 500 });
  assert.deepEqual(rangeOf([300, 500], undefined, 600), { min: 300, max: 600 });
  assert.deepEqual(rangeOf([300, 500], undefined, 100), { min: 100, max: 500 });
  assert.deepEqual(rangeOf([300, 500], 0, 600), { min: 0, max: 600 });
});

test('the line runs from the lowest at the base to the highest at the top', () => {
  assert.equal(linePath([0, 5, 10], 0, 10), 'M0 100 L50 50 L100 0');
});

test('one point has no segment, equal values run flat through the middle', () => {
  assert.equal(linePath([4], 0, 10), 'M50 60');
  assert.equal(linePath([3, 3], 3, 3), 'M0 50 L100 50');
});

test('the area closes the line down to the base', () => {
  assert.equal(areaPath([0, 10], 0, 10), 'M0 100 L100 0 L100 100 L0 100 Z');
});

test('the woven area is clipped to the points in percent, closed down to the base', () => {
  assert.equal(
    areaClip([0, 5, 10], 0, 10),
    'polygon(0% 100%, 50% 50%, 100% 0%, 100% 100%, 0% 100%)',
  );
  assert.equal(areaClip([3, 3], 3, 3), 'polygon(0% 50%, 100% 50%, 100% 100%, 0% 100%)');
});

test('an id from the renderer keeps only what url(#…) can hold', () => {
  assert.equal(safeId(':r1a:'), 'r1a');
  assert.equal(safeId('«r2»-x_y'), 'r2-x_y');
  assert.notEqual(safeId(':r1:'), safeId(':r2:'));
});

test('the pointer finds the nearest point and stays inside the plot', () => {
  assert.equal(nearestPoint(0.3, 5), 1);
  assert.equal(nearestPoint(2, 5), 4);
  assert.equal(nearestPoint(-1, 5), 0);
  assert.equal(nearestPoint(0.7, 1), 0);
});

test('the pointer finds the bar under it, the last bar at the far edge', () => {
  assert.equal(barAt(0.5, 4), 2);
  assert.equal(barAt(1, 4), 3);
  assert.equal(barAt(-1, 4), 0);
});

test('labels all stay when they fit; else every n-th stays, counted from the last', () => {
  assert.deepEqual(spread(5, 7), [0, 1, 2, 3, 4]);
  assert.deepEqual(spread(12, 5), [2, 5, 8, 11]);
  assert.deepEqual(spread(30, 6), [4, 9, 14, 19, 24, 29]);
  assert.deepEqual(spread(8, 7), [1, 3, 5, 7]);
  assert.deepEqual(spread(1, 6), [0]);
});

test('many bars carry a value only on the current and the highest', () => {
  const few = [{ value: 1 }, { value: 2 }];
  assert.equal(showsValue(few, 0), true);
  const many = [1, 5, 3, 2, 2, 2, 2, 2].map((value, index) => ({ value, current: index === 7 }));
  assert.equal(showsValue(many, 1), true);
  assert.equal(showsValue(many, 7), true);
  assert.equal(showsValue(many, 3), false);
});

test('a readout keeps inside the plot at either end', () => {
  assert.equal(anchorOf(0.1), 'start');
  assert.equal(anchorOf(0.5), 'middle');
  assert.equal(anchorOf(0.9), 'end');
});

test('shares follow the values, a part at 0 has none, a whole of 0 gives none', () => {
  assert.deepEqual(shares([1, 1, 2]), [25, 25, 50]);
  assert.deepEqual(shares([3, 0, 1]), [75, 0, 25]);
  assert.deepEqual(shares([0, 0]), [0, 0]);
});
