// The handles in the gaps of a row (plan 31, part A): with two or more selected things standing in
// a row or a column (`rowOf`), a handle sits in the middle of each gap. Dragging one sets every gap
// of the row at once (`withGap`, the first thing stays): the dragged gap gone the pointer's way
// along the row, in whole pixels, at the kit's spacing token nearest it when that is within
// `SNAP_PX` on the screen (Ctrl or Cmd: no snap). Each handle's label says its gap, as a distance
// of a move does. The drag is the label's (`move.ts`): one step a frame, Esc puts the row back, and
// the release is one placement of the row. The handles live in the guides' layer, in world pixels.

import type { Box, Point } from '../canvas/zoom.ts';
import { nearestToken } from './arrange/align.ts';
import { endOf, other, type Row, rowOf, startOf, withGap } from './arrange/row.ts';
import { SNAP_PX, type SpacingToken } from './arrange/snap.ts';
import { type Carry, gapText } from './guides.ts';
import { type MoveDeps, type MoveKeys, mountMove } from './move.ts';

/** Where a handle sits, the middle of a gap, and the gap; world pixels. */
export type Spot = { at: Point; gap: number };

/**
 * A handle for each gap of `row`: along the row in the middle of the gap, across it in the middle
 * of what the two boxes beside the gap share.
 */
export function spotsOf(row: Pick<Row, 'axis' | 'order'>, boxes: ReadonlyMap<string, Box>): Spot[] {
  const { axis } = row;
  const cross = other(axis);
  const spots: Spot[] = [];
  for (let index = 1; index < row.order.length; index += 1) {
    const a = boxes.get(row.order[index - 1] ?? '');
    const b = boxes.get(row.order[index] ?? '');
    if (!a || !b) continue;
    const along = (endOf(a, axis) + startOf(b, axis)) / 2;
    const low = Math.max(startOf(a, cross), startOf(b, cross));
    const middle = (low + Math.min(endOf(a, cross), endOf(b, cross))) / 2;
    spots.push({
      at: axis === 'x' ? { x: along, y: middle } : { x: middle, y: along },
      gap: startOf(b, axis) - endOf(a, axis),
    });
  }
  return spots;
}

/** The token whose size a gap is, in whole pixels; `null` for none. */
const tokenAt = (gap: number, tokens: readonly SpacingToken[]): string | null =>
  tokens.find((token) => token.px === Math.round(gap))?.name ?? null;

/**
 * The gap a handle makes of `start` when dragged `way` world pixels along its row: never below 0,
 * the nearest token when it is within `SNAP_PX / zoom` and the drag is not `free`, else whole pixels.
 */
export function gapAfter(
  start: number,
  way: number,
  tokens: readonly SpacingToken[],
  zoom: number,
  free: boolean,
): number {
  const raw = Math.max(0, start + way);
  const near = free ? null : nearestToken(raw, tokens);
  return near !== null && Math.abs(near.px - raw) <= SNAP_PX / zoom ? near.px : Math.round(raw);
}

export type GapDeps = Carry & { zoom(): number; tokens(): readonly SpacingToken[] };

/**
 * The drag of the handle of a gap `start` wide in `row` (`boxes` as at the press): every gap
 * becomes the dragged one's; `shown` hears each step's places, for the handles to follow.
 */
export function gapDrag(
  row: Row,
  boxes: ReadonlyMap<string, Box>,
  start: number,
  deps: GapDeps,
  shown: (places: ReadonlyMap<string, Point>) => void,
): Omit<MoveDeps, 'click'> {
  let tokens: readonly SpacingToken[] = [];
  let zoom = 1;
  const placesAt = (dx: number, dy: number, keys: MoveKeys): Map<string, Point> =>
    withGap(row, boxes, gapAfter(start, row.axis === 'x' ? dx : dy, tokens, zoom, keys.free));
  return {
    zoom: () => deps.zoom(),
    begin() {
      tokens = deps.tokens();
      zoom = deps.zoom();
      deps.lift();
    },
    step(dx, dy, keys) {
      const places = placesAt(dx, dy, keys);
      deps.draw(places);
      shown(places);
    },
    end: (dx, dy, keys) => deps.drop(row.order, placesAt(dx, dy, keys)),
    cancel: () => deps.drop(row.order, null),
  };
}

export type GapHandles = {
  /** The handles of the selected things again; none when they stand in no row. */
  show(): void;
  hide(): void;
};

type Handle = { element: HTMLElement; label: HTMLElement; stop: () => void };

/** `boxes` are the selected things' boxes, as the board placed them. */
export function mountGapHandles(
  deps: GapDeps & { layer: HTMLElement; boxes(): ReadonlyMap<string, Box> },
): GapHandles {
  const { layer } = deps;
  let handles: Handle[] = [];
  /** A handle is dragged: the handles stay, and follow it. */
  let dragging = false;

  function hide(): void {
    if (dragging) return;
    for (const handle of handles) {
      handle.stop();
      handle.element.remove();
    }
    handles = [];
  }

  /** Every handle at its gap of `boxes`, with the gap in its label. */
  function put(row: Row, boxes: ReadonlyMap<string, Box>, tokens: readonly SpacingToken[]): void {
    spotsOf(row, boxes).forEach((spot, index) => {
      const handle = handles[index];
      if (!handle) return;
      handle.element.style.left = `${spot.at.x}px`;
      handle.element.style.top = `${spot.at.y}px`;
      const words = gapText(spot.gap, tokenAt(spot.gap, tokens));
      if (handle.label.textContent !== words) handle.label.textContent = words;
    });
  }

  function make(
    row: Row,
    boxes: ReadonlyMap<string, Box>,
    start: number,
    tokens: readonly SpacingToken[],
  ): Handle {
    const element = document.createElement('div');
    element.className = 'board-gap';
    element.dataset.axis = row.axis;
    // Focusable by script only: the drag takes the keys, so Esc reaches the page.
    element.tabIndex = -1;
    const label = document.createElement('span');
    label.className = 'board-gap-label';
    element.append(label);
    layer.append(element);
    const drag = gapDrag(row, boxes, start, deps, (places) => {
      const moved = [...boxes].map(
        ([name, box]) => [name, { ...box, ...places.get(name) }] as const,
      );
      put(row, new Map(moved), tokens);
    });
    const settle = (): void => {
      dragging = false;
      layer.removeAttribute('data-gap-drag');
    };
    const stop = mountMove(element, {
      ...drag,
      begin() {
        dragging = true;
        layer.toggleAttribute('data-gap-drag', true);
        drag.begin();
      },
      end(dx, dy, keys) {
        settle();
        drag.end(dx, dy, keys);
      },
      cancel() {
        settle();
        drag.cancel();
      },
      click: () => undefined,
    });
    return { element, label, stop };
  }

  return {
    show() {
      if (dragging) return;
      hide();
      const boxes = deps.boxes();
      const row = rowOf(boxes);
      if (row === null) return;
      const tokens = deps.tokens();
      handles = row.gaps.map((gap) => make(row, boxes, gap, tokens));
      put(row, boxes, tokens);
    },
    hide,
  };
}
