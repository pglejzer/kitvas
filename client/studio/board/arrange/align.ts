// Aligning, distributing and tidying up the boxes of selected things (plan 31). Pure, in world
// pixels: each rule answers the new top left of every box, whole pixels, one that stays included.

import { type Box, type Point, unionBox } from '../../canvas/zoom.ts';
import { type Axis, endOf, sizeOf, sortedBy, startOf, withGap } from './row.ts';
import type { SpacingToken } from './snap.ts';

export type Align = 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom';

/** Every box moved to the `how` edge, or the middle, of the box around them all. */
export function aligned(boxes: ReadonlyMap<string, Box>, how: Align): Map<string, Point> {
  const places = new Map<string, Point>();
  const all = unionBox([...boxes.values()]);
  if (!all) return places;
  const to = (box: Box): Point => {
    const free = { x: all.width - box.width, y: all.height - box.height };
    switch (how) {
      case 'left':
        return { x: all.x, y: box.y };
      case 'centre':
        return { x: all.x + free.x / 2, y: box.y };
      case 'right':
        return { x: all.x + free.x, y: box.y };
      case 'top':
        return { x: box.x, y: all.y };
      case 'middle':
        return { x: box.x, y: all.y + free.y / 2 };
      case 'bottom':
        return { x: box.x, y: all.y + free.y };
    }
  };
  for (const [id, box] of boxes) {
    const { x, y } = to(box);
    places.set(id, { x: Math.round(x), y: Math.round(y) });
  }
  return places;
}

/** The first and the last box stay; the gaps between all of them along `axis` become equal. */
export function distributed(boxes: ReadonlyMap<string, Box>, axis: Axis): Map<string, Point> {
  const sorted = sortedBy(boxes, axis);
  const first = sorted[0];
  const last = sorted.at(-1);
  if (!first || !last) return new Map();
  const between = sorted.slice(1, -1).reduce((sum, [, box]) => sum + sizeOf(box, axis), 0);
  const free = startOf(last[1], axis) - endOf(first[1], axis) - between;
  const gap = sorted.length > 1 ? free / (sorted.length - 1) : 0;
  const places = withGap({ axis, order: sorted.map(([id]) => id) }, boxes, gap);
  places.set(last[0], { x: last[1].x, y: last[1].y });
  return places;
}

/** The token nearest to `px` (the first of two as near); `null` with no token. */
export function nearestToken(px: number, tokens: readonly SpacingToken[]): SpacingToken | null {
  let best: SpacingToken | null = null;
  for (const token of tokens) {
    if (!best || Math.abs(token.px - px) < Math.abs(best.px - px)) best = token;
  }
  return best;
}

/** The token nearest to the average of the positive `gaps`, else that average in whole pixels. */
function gapOf(gaps: readonly number[], tokens: readonly SpacingToken[]): number {
  const positive = gaps.filter((gap) => gap > 0);
  const average = positive.length === 0 ? 0 : positive.reduce((a, b) => a + b) / positive.length;
  return nearestToken(average, tokens)?.px ?? Math.round(average);
}

type Band = { top: number; bottom: number; items: [string, Box][] };

/** The rows of boxes, by vertical overlap in top order, each row left to right. */
function linesOf(boxes: ReadonlyMap<string, Box>): Band[] {
  const lines: Band[] = [];
  for (const entry of sortedBy(boxes, 'y')) {
    const [, box] = entry;
    const line = lines.at(-1);
    if (line && box.y < line.bottom) {
      line.items.push(entry);
      line.bottom = Math.max(line.bottom, box.y + box.height);
    } else lines.push({ top: box.y, bottom: box.y + box.height, items: [entry] });
  }
  for (const line of lines) line.items.sort(([, a], [, b]) => a.x - b.x);
  return lines;
}

/**
 * The boxes laid out in the order they stand in with the gap of the nearest spacing token: one row
 * across, a column down, else a grid of rows. The first box's top left stays.
 */
export function tidied(
  boxes: ReadonlyMap<string, Box>,
  tokens: readonly SpacingToken[],
): Map<string, Point> {
  const lines = linesOf(boxes);
  const [lead] = lines;
  if (!lead) return new Map();
  const order = (axis: Axis, ids: string[], gap: number) =>
    withGap({ axis, order: ids }, boxes, gap);
  const across = lines.flatMap(({ items }) =>
    items.flatMap(([, box], i) => {
      const before = items[i - 1];
      return before ? [box.x - before[1].x - before[1].width] : [];
    }),
  );
  const down = lines.flatMap((line, i) => {
    const before = lines[i - 1];
    return before ? [line.top - before.bottom] : [];
  });
  if (lines.length === 1)
    return order(
      'x',
      lead.items.map(([id]) => id),
      gapOf(across, tokens),
    );
  if (lines.every((line) => line.items.length === 1))
    return order(
      'y',
      lines.flatMap((line) => line.items.map(([id]) => id)),
      gapOf(down, tokens),
    );

  const gapAcross = gapOf(across, tokens);
  const gapDown = gapOf(down, tokens);
  const places = new Map<string, Point>();
  const left = lead.items[0]?.[1].x ?? 0;
  let top = lead.items[0]?.[1].y ?? 0;
  for (const line of lines) {
    let x = left;
    for (const [id, box] of line.items) {
      places.set(id, { x: Math.round(x), y: Math.round(top) });
      x += box.width + gapAcross;
    }
    top += Math.max(...line.items.map(([, box]) => box.height)) + gapDown;
  }
  return places;
}
