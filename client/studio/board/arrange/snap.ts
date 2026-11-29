// Snapping a moved box on the board (plan 31): edges and centres against the other boxes, the
// kit's spacing tokens, and gaps equal to a gap between two others. Pure, in world pixels: the
// boxes are taken once at a press and every step of a move asks this one function.

import type { Box } from '../../canvas/zoom.ts';
import { nearestToken } from './align.ts';
import { type Axis, endOf, moveTo, other, overlaps, sizeOf, startOf } from './row.ts';

/** How far a snap reaches on the screen, in pixels; in world pixels it is this over the zoom. */
export const SNAP_PX = 6;

export type SpacingToken = { name: string; px: number };

export type Target = { box: Box; kind: 'thing' | 'card' | 'section' };

/** `axis: 'x'` is a vertical line at `x = at` from `y = from` to `to`; `'y'` the other way. */
export type Line = { axis: Axis; at: number; from: number; to: number };

/** A distance along `axis` from `from` to `to`, drawn at `across` on the other axis. */
export type Gap = { axis: Axis; from: number; to: number; across: number; token: string | null };

export type SnapInput = {
  moved: Box;
  targets: readonly Target[];
  tokens: readonly SpacingToken[];
  zoom: number;
  free: boolean;
};

export type Snap = { box: Box; lines: Line[]; gaps: Gap[]; equal: Gap[] };

type Side = -1 | 1;
const SIDES: readonly Side[] = [-1, 1];
const AXES: readonly Axis[] = ['x', 'y'];

/** The nearest box on one side of a box that overlaps it on the other axis, and the gap to it. */
type Near = { box: Box; gap: number; side: Side };

function nearest(box: Box, boxes: readonly Box[], axis: Axis, side: Side): Near | null {
  let best: Near | null = null;
  for (const one of boxes) {
    if (one === box || !overlaps(box, one, other(axis))) continue;
    const gap =
      side === 1 ? startOf(one, axis) - endOf(box, axis) : startOf(box, axis) - endOf(one, axis);
    if (gap >= 0 && (!best || gap < best.gap)) best = { box: one, gap, side };
  }
  return best;
}

/** The gap between `box` and the box near it, drawn in the middle of what they share across. */
function gapTo(box: Box, near: Near, axis: Axis, tokens: readonly SpacingToken[]): Gap {
  const cross = other(axis);
  const [from, to] =
    near.side === 1
      ? [endOf(box, axis), startOf(near.box, axis)]
      : [endOf(near.box, axis), startOf(box, axis)];
  const across =
    (Math.max(startOf(box, cross), startOf(near.box, cross)) +
      Math.min(endOf(box, cross), endOf(near.box, cross))) /
    2;
  return { axis, from, to, across, token: tokens.find((t) => t.px === to - from)?.name ?? null };
}

/** What a candidate draws once the box has moved to where it leads. */
type Mark = { line?: Line; equal?: Gap[] };
const NOTHING: Mark = {};

/** A move of the box along the axis, and what it draws. */
type Candidate = { delta: number; mark: (snapped: Box) => Mark };

const pointsOf = (box: Box, axis: Axis): number[] => [
  startOf(box, axis),
  startOf(box, axis) + sizeOf(box, axis) / 2,
  endOf(box, axis),
];

function candidates(input: SnapInput, boxes: readonly Box[], axis: Axis): Candidate[] {
  const { moved, tokens } = input;
  const reach = SNAP_PX / input.zoom;
  const cross = other(axis);
  const found: Candidate[] = [];
  const mine = pointsOf(moved, axis);

  for (const box of boxes) {
    for (const at of pointsOf(box, axis)) {
      for (const from of mine) {
        if (Math.abs(at - from) > reach) continue;
        found.push({
          delta: at - from,
          mark: (snapped) => ({
            line: {
              axis,
              at,
              from: Math.min(startOf(snapped, cross), startOf(box, cross)),
              to: Math.max(endOf(snapped, cross), endOf(box, cross)),
            },
          }),
        });
      }
    }
  }

  const near = SIDES.flatMap((side) => nearest(moved, boxes, axis, side) ?? []);
  // A gap that equals the distance of a token, or of a gap between two other boxes in a row.
  const gaps: { one: Near; size: number; base: { box: Box; next: Near } | null }[] = near.flatMap(
    (one) => {
      const token = nearestToken(one.gap, tokens);
      return token ? [{ one, size: token.px, base: null }] : [];
    },
  );
  for (const box of boxes) {
    const next = nearest(box, boxes, axis, 1);
    if (!next || next.gap <= 0) continue;
    for (const one of near) gaps.push({ one, size: next.gap, base: { box, next } });
  }
  for (const { one, size, base } of gaps) {
    const delta = one.side === 1 ? one.gap - size : size - one.gap;
    if (Math.abs(delta) > reach) continue;
    found.push({
      delta,
      mark: (snapped) =>
        base
          ? {
              equal: [gapTo(snapped, one, axis, tokens), gapTo(base.box, base.next, axis, tokens)],
            }
          : NOTHING,
    });
  }
  return found;
}

/** The nearest candidate's move and every candidate that makes that same move. */
function nearestOf(found: readonly Candidate[]): { delta: number; chosen: Candidate[] } {
  let delta = 0;
  let best = Number.POSITIVE_INFINITY;
  for (const one of found) {
    if (Math.abs(one.delta) < best) {
      best = Math.abs(one.delta);
      delta = one.delta;
    }
  }
  return { delta, chosen: found.filter((one) => one.delta === delta) };
}

/** The distances from a box to the nearest box on each of its four sides. */
function gapsOf(box: Box, boxes: readonly Box[], tokens: readonly SpacingToken[]): Gap[] {
  return AXES.flatMap((axis) =>
    SIDES.flatMap((side) => {
      const near = nearest(box, boxes, axis, side);
      return near ? [gapTo(box, near, axis, tokens)] : [];
    }),
  );
}

/**
 * The box a move of `input.moved` comes to: per axis the nearest candidate within `SNAP_PX / zoom`
 * wins, with the lines and the equal gaps to draw, whole pixels. With `free` it is the box as
 * given and nothing to draw but the distances.
 */
export function snapMove(input: SnapInput): Snap {
  const boxes = input.targets.map((target) => target.box);
  if (input.free)
    return {
      box: input.moved,
      lines: [],
      gaps: gapsOf(input.moved, boxes, input.tokens),
      equal: [],
    };
  const x = nearestOf(candidates(input, boxes, 'x'));
  const y = nearestOf(candidates(input, boxes, 'y'));
  const box = moveTo(
    moveTo(input.moved, 'x', Math.round(input.moved.x + x.delta)),
    'y',
    Math.round(input.moved.y + y.delta),
  );
  const marks = [...x.chosen, ...y.chosen].map((one) => one.mark(box));
  return {
    box,
    lines: marks.flatMap((mark) => mark.line ?? []),
    gaps: gapsOf(box, boxes, input.tokens),
    equal: marks.flatMap((mark) => mark.equal ?? []),
  };
}
