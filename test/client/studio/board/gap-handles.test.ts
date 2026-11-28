import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Row, rowOf } from '../../../../client/studio/board/arrange/row.ts';
import { gapAfter, gapDrag, spotsOf } from '../../../../client/studio/board/gap-handles.ts';
import type { Box, Point } from '../../../../client/studio/canvas/zoom.ts';

const NONE = { free: false, axis: false };
const TOKENS = [
  { name: 'space-24', px: 24 },
  { name: 'space-32', px: 32 },
];

/** Three things side by side, 24 px apart. */
const BOXES = new Map<string, Box>([
  ['A', { x: 0, y: 0, width: 100, height: 50 }],
  ['B', { x: 124, y: 10, width: 100, height: 50 }],
  ['C', { x: 248, y: 0, width: 100, height: 40 }],
]);

test('a handle sits in the middle of each gap, across in the middle of what the two share', () => {
  const row = rowOf(BOXES);
  assert.ok(row);
  assert.deepEqual(spotsOf(row, BOXES), [
    { at: { x: 112, y: 30 }, gap: 24 },
    { at: { x: 236, y: 25 }, gap: 24 },
  ]);
  const column = new Map<string, Box>([
    ['A', { x: 0, y: 0, width: 100, height: 50 }],
    ['B', { x: 20, y: 66, width: 100, height: 50 }],
  ]);
  const down = rowOf(column);
  assert.ok(down);
  assert.deepEqual(spotsOf(down, column), [{ at: { x: 60, y: 58 }, gap: 16 }]);
});

test('a dragged gap snaps to the nearest token within 6 screen pixels, else whole pixels, not below 0', () => {
  assert.equal(gapAfter(24, 5, TOKENS, 1, false), 32);
  // At 400 % the reach is 1.5 world pixels; at 10 % it is 60.
  assert.equal(gapAfter(24, 5, TOKENS, 4, false), 29);
  assert.equal(gapAfter(24, 40.4, TOKENS, 0.1, false), 32);
  assert.equal(gapAfter(24, 5.4, TOKENS, 1, true), 29);
  assert.equal(gapAfter(10, -30, [], 1, false), 0);
});

type Heard = unknown[];

function dragOf(row: Row): {
  drag: ReturnType<typeof gapDrag>;
  heard: Heard[];
  shown: Record<string, Point>[];
} {
  const heard: Heard[] = [];
  const shown: Record<string, Point>[] = [];
  const drag = gapDrag(
    row,
    BOXES,
    24,
    {
      lift: () => heard.push(['lift']),
      draw: (places) => heard.push(['draw', Object.fromEntries(places)]),
      drop: (names, places) =>
        heard.push(['drop', [...names], places === null ? null : Object.fromEntries(places)]),
      zoom: () => 1,
      tokens: () => TOKENS,
    },
    (places) => shown.push(Object.fromEntries(places)),
  );
  return { drag, heard, shown };
}

test('dragging a handle sets every gap of the row, the first thing staying; the release is one drop', () => {
  const row = rowOf(BOXES);
  assert.ok(row);
  const { drag, heard, shown } = dragOf(row);
  drag.begin();
  drag.step(5, 3, NONE);
  drag.end(5, 3, NONE);
  const places = { A: { x: 0, y: 0 }, B: { x: 132, y: 10 }, C: { x: 264, y: 0 } };
  assert.deepEqual(heard, [['lift'], ['draw', places], ['drop', ['A', 'B', 'C'], places]]);
  assert.deepEqual(shown, [places]);
});

test('Ctrl drags a gap freely, and Esc puts the row back', () => {
  const row = rowOf(BOXES);
  assert.ok(row);
  const { drag, heard } = dragOf(row);
  drag.begin();
  drag.step(5, 0, { free: true, axis: false });
  drag.cancel();
  assert.deepEqual(heard, [
    ['lift'],
    ['draw', { A: { x: 0, y: 0 }, B: { x: 129, y: 10 }, C: { x: 258, y: 0 } }],
    ['drop', ['A', 'B', 'C'], null],
  ]);
});
