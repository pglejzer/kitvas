// Where the people's pointers and tabs go in the page, so the overlay never makes it wider or
// longer. No DOM here: places and sizes in page pixels come in. A size is one on the screen, so it
// is multiplied by `scale`, the inverse of the canvas zoom.

import type { Scroll } from '../../channel/protocol.ts';
import type { Point, Rect } from '../page/place.ts';

export type Size = { width: number; height: number };

/** How far the arrow and the dot reach right of and below their place (`POINTER_RULES`). */
const ARROW = { width: 17, height: 19 };
const DOT = { width: 10, height: 10 };
/** The name's left edge right of the place, and its top under the arrow's place and the dot's. */
const NAME_LEFT = 13;
const NAME_TOP = { arrow: 16, dot: 7 };

/** The place at these shares of the box's width and height. */
export function placeInBox(box: Rect, share: Scroll): Scroll {
  return { x: box.left + share.x * box.width, y: box.top + share.y * box.height };
}

/** A pointer's place: the arrow and the dot stop at the page's right edge and bottom. */
export function placePointer(at: Scroll, tap: boolean, page: Size, scale: number): Scroll {
  const reach = tap ? DOT : ARROW;
  return {
    x: Math.min(at.x, page.width - reach.width * scale),
    y: Math.min(at.y, page.height - reach.height * scale),
  };
}

/** Whether the name has no room right of the pointer (`left`) or under it (`up`). */
export function flipsOf(
  at: Scroll,
  tap: boolean,
  name: Size,
  page: Size,
  scale: number,
): { left: boolean; up: boolean } {
  const top = tap ? NAME_TOP.dot : NAME_TOP.arrow;
  return {
    left: at.x + (NAME_LEFT + name.width) * scale > page.width,
    up: at.y + (top + name.height) * scale > page.height,
  };
}

/** The tabs of an outline: over its top left corner, inside it with no room above. */
export function placeTab(ring: Rect, row: Size, pageWidth: number, scale: number): Point {
  const left = Math.max(0, Math.min(ring.left, pageWidth - row.width * scale));
  const above = ring.top - row.height * scale;
  return { left, top: above >= 0 ? above : ring.top };
}
