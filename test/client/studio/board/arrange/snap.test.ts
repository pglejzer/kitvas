import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SNAP_PX,
  type SnapInput,
  snapMove,
  type Target,
} from '../../../../../client/studio/board/arrange/snap.ts';

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const thing = (x: number, y: number, width: number, height: number): Target => ({
  box: box(x, y, width, height),
  kind: 'thing',
});
const input = (moved: SnapInput['moved'], targets: Target[], more: Partial<SnapInput> = {}) => ({
  moved,
  targets,
  tokens: [],
  zoom: 1,
  free: false,
  ...more,
});

test('the reach is six screen pixels', () => {
  assert.equal(SNAP_PX, 6);
});

test('a box 4 px right of the left edge of another snaps to it with one line spanning both', () => {
  const snap = snapMove(input(box(104, 0, 50, 20), [thing(100, 100, 80, 40)]));
  assert.deepEqual(snap.box, box(100, 0, 50, 20));
  assert.deepEqual(snap.lines, [{ axis: 'x', at: 100, from: 0, to: 140 }]);
  assert.deepEqual(snap.equal, []);
  assert.deepEqual(snap.gaps, [{ axis: 'y', from: 20, to: 100, across: 125, token: null }]);
});

test('the reach is 60 world pixels at 10 % and 1.5 at 400 %', () => {
  const target = [thing(0, 0, 100, 100)];
  const at = (x: number, zoom: number) => snapMove(input(box(x, 20, 100, 20), target, { zoom }));
  assert.equal(at(150, 1).box.x, 150);
  assert.equal(at(150, 0.1).box.x, 100, 'the left edge, 50 away, at 10 %');
  assert.equal(at(101, 4).box.x, 100, '1 away at 400 %');
  assert.equal(at(102, 4).box.x, 102, '2 away is out of reach at 400 %');
});

test('of two candidates on one axis the nearer wins', () => {
  const targets = [thing(100, 200, 40, 40), thing(107, 400, 40, 40)];
  const snap = snapMove(input(box(104, 0, 20, 20), targets));
  assert.equal(snap.box.x, 107);
  assert.equal(snap.box.y, 0, 'nothing in reach on the other axis');
  assert.deepEqual(snap.lines.map((line) => [line.axis, line.at]).sort(), [
    ['x', 107],
    ['x', 127],
  ]);
});

test('free leaves the box as given, draws nothing and still measures the gaps', () => {
  const snap = snapMove(input(box(104, 0, 50, 20), [thing(100, 100, 80, 40)], { free: true }));
  assert.deepEqual(snap.box, box(104, 0, 50, 20));
  assert.deepEqual(snap.lines, []);
  assert.deepEqual(snap.equal, []);
  assert.deepEqual(snap.gaps, [{ axis: 'y', from: 20, to: 100, across: 129, token: null }]);
});

test('a gap near a token snaps to it and the gap names the token', () => {
  const tokens = [{ name: 'space-24', px: 24 }];
  const snap = snapMove(input(box(122, 20, 100, 20), [thing(0, 0, 100, 100)], { tokens }));
  assert.deepEqual(snap.box, box(124, 20, 100, 20));
  assert.deepEqual(snap.lines, []);
  assert.deepEqual(snap.gaps, [{ axis: 'x', from: 100, to: 124, across: 30, token: 'space-24' }]);
  // Out of reach of the token: nothing moves and the gap names none.
  const far = snapMove(input(box(140, 20, 100, 20), [thing(0, 0, 100, 100)], { tokens }));
  assert.deepEqual(far.box, box(140, 20, 100, 20));
  assert.equal(far.gaps[0]?.token, null);
});

test('a gap equal to one between two other boxes in a row snaps and both gaps are marked', () => {
  const targets = [thing(0, 0, 50, 100), thing(80, 0, 50, 100)];
  const snap = snapMove(input(box(163, 20, 50, 20), targets));
  assert.deepEqual(snap.box, box(160, 20, 50, 20));
  assert.deepEqual(snap.lines, []);
  assert.deepEqual(snap.equal, [
    { axis: 'x', from: 130, to: 160, across: 30, token: null },
    { axis: 'x', from: 50, to: 80, across: 50, token: null },
  ]);
});

test('the result is whole pixels, also with nothing in reach', () => {
  const snap = snapMove(input(box(103.6, 0.4, 50, 20), [thing(500, 500, 40, 40)]));
  assert.deepEqual(snap.box, box(104, 0, 50, 20));
  assert.deepEqual(snap.lines, []);
});
