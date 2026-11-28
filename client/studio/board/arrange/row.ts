// Boxes along one axis (plan 31): the axis helpers the arranging rules share, and the rows of
// things that stand side by side (or one above the other), which the gap handles move together.
// Pure, in world pixels.

import type { Box, Point } from '../../canvas/zoom.ts';

export type Axis = 'x' | 'y';

export const other = (axis: Axis): Axis => (axis === 'x' ? 'y' : 'x');
export const startOf = (box: Box, axis: Axis): number => (axis === 'x' ? box.x : box.y);
export const sizeOf = (box: Box, axis: Axis): number => (axis === 'x' ? box.width : box.height);
export const endOf = (box: Box, axis: Axis): number => startOf(box, axis) + sizeOf(box, axis);

/** Whether two boxes share more than an edge along `axis`. */
export const overlaps = (a: Box, b: Box, axis: Axis): boolean =>
  startOf(a, axis) < endOf(b, axis) && startOf(b, axis) < endOf(a, axis);

/** The box with its start along `axis` at `start`. */
export const moveTo = (box: Box, axis: Axis, start: number): Box =>
  axis === 'x' ? { ...box, x: start } : { ...box, y: start };

/** The boxes with their ids, by their start along `axis`. */
export const sortedBy = (boxes: ReadonlyMap<string, Box>, axis: Axis): [string, Box][] =>
  [...boxes].sort(([, a], [, b]) => startOf(a, axis) - startOf(b, axis));

/** Boxes along `axis` in the order of `order`, with the `gaps` between each and the next. */
export type Row = { axis: Axis; order: string[]; gaps: number[] };

function rowAlong(boxes: ReadonlyMap<string, Box>, axis: Axis): Row | null {
  const sorted = sortedBy(boxes, axis);
  const gaps: number[] = [];
  let before: Box | undefined;
  for (const [, box] of sorted) {
    if (before) {
      if (!overlaps(before, box, other(axis)) || overlaps(before, box, axis)) return null;
      gaps.push(startOf(box, axis) - endOf(before, axis));
    }
    before = box;
  }
  return sorted.length < 2 ? null : { axis, order: sorted.map(([id]) => id), gaps };
}

/** The row two or more boxes stand in, across first, else down; `null` when they are none. */
export const rowOf = (boxes: ReadonlyMap<string, Box>): Row | null =>
  rowAlong(boxes, 'x') ?? rowAlong(boxes, 'y');

/**
 * The new top left of every box of a row with `gap` between each box and the next (a whole
 * number or not: only the places are rounded); the first stays where it is.
 */
export function withGap(
  row: Pick<Row, 'axis' | 'order'>,
  boxes: ReadonlyMap<string, Box>,
  gap: number,
): Map<string, Point> {
  const places = new Map<string, Point>();
  let end: number | null = null;
  for (const id of row.order) {
    const box = boxes.get(id);
    if (!box) continue;
    const start: number = end === null ? startOf(box, row.axis) : end + gap;
    const { x, y } = moveTo(box, row.axis, Math.round(start));
    places.set(id, { x, y });
    end = start + sizeOf(box, row.axis);
  }
  return places;
}
