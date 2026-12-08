// The board's rules on the page (plan 30), pure so they are tested without a DOM: a place from a
// pointer, the range of a place (C1), the part of a thing's frame the page shows, and where the
// world sits when the scrolled area (`arrange/area.ts`) reaches past the cards.
// A place is in whole world pixels from the top left of the page at the width its thing was taken
// at; `drawnX` lays it beside the cards shown, whatever their width.

import {
  gapOf,
  importedOf,
  MAX_BOX,
  MAX_PLACE,
  THING_NAME,
  type Thing,
} from '../../../src/shared/values/board.ts';
import { isRecord } from '../../../src/shared/values/guards.ts';
import type { ReadValue, Recorded } from '../../../src/shared/values/reads.ts';
import { MAX_REACH, type Reach } from '../../channel/protocol.ts';
import { isPath } from '../../channel/structure-protocol.ts';
import { type Box, PAD, type Pad, type Placement, type Point } from '../canvas/zoom.ts';

/** Whole world pixels within the range of a place; a bad number is 0. */
const inRange = (value: number): number =>
  Number.isFinite(value) ? Math.min(MAX_PLACE, Math.max(-MAX_PLACE, Math.round(value))) : 0;

/** A place kept in the range C1 allows. */
export const placeOf = (x: number, y: number): Point => ({ x: inRange(x), y: inRange(y) });

/** The cards shown: their left and right edges, in world pixels from the lead frame's top left. */
export type Span = { left: number; right: number };

/**
 * Where a thing lies across, from the lead frame's top left, for its place `x` and the width of the
 * card it was taken at (`card`): left of the page it keeps its distance from the cards' left edge,
 * right of it from their right edge, and over or under the page its share of the page's width, so
 * a wider page never covers it. Shown alone at the width it was taken at, it lies at its place.
 */
export function drawnX(x: number, card: number, span: Span): number {
  const width = span.right - span.left;
  // Cards not laid out yet have no width: the place as it is.
  if (!(width > 0)) return x;
  if (x < 0) return span.left + x;
  if (x >= card) return span.right + x - card;
  return span.left + (x * width) / card;
}

/** The place `x` of a thing drawn at `drawn` across (the way back of `drawnX`), whole pixels. */
export function placedX(drawn: number, card: number, span: Span): number {
  const width = span.right - span.left;
  if (!(width > 0)) return inRange(drawn);
  if (drawn < span.left) return inRange(drawn - span.left);
  if (drawn >= span.right) return inRange(drawn - span.right + card);
  return inRange(((drawn - span.left) * card) / width);
}

/**
 * Where the pointer is, as a place: `pointer` and `card` (the top left of the frame of the card
 * of the width shown) in page pixels, which the canvas draws at `zoom`.
 */
export function worldPoint(
  pointer: Point,
  card: { left: number; top: number },
  zoom: number,
): Point {
  const scale = zoom > 0 && Number.isFinite(zoom) ? zoom : 1;
  return placeOf((pointer.x - card.left) / scale, (pointer.y - card.top) / scale);
}

/**
 * The part of a thing's frame the page shows: the box the frame told plus its reach, from the
 * box's top left, and where the frame sits in it. The frame keeps the box at `MAX_REACH` from its
 * own top left (`client/frame/page/thing.ts`).
 */
export type Cut = { left: number; top: number; width: number; height: number; frame: Point };

export function cutOf(width: number, height: number, reach: Reach): Cut {
  return {
    left: -reach.left,
    top: -reach.top,
    width: reach.left + width + reach.right,
    height: reach.top + height + reach.bottom,
    frame: { x: reach.left - MAX_REACH, y: reach.top - MAX_REACH },
  };
}

/**
 * Where the world sits when the scrolled area reaches past the cards: `cards` is the placement of
 * the cards alone (`placeWorld`), `area` the scrolled area at `zoom`. The cards stay where they
 * are while the area fits in the room around them; past it, the world moves right (or down) by as
 * much as the area reaches past the room, and the content grows to hold the rest. `left` and
 * `top` are the world's corner in the content.
 */
export function spread(cards: Placement, area: Box, zoom: number, pad: Pad = PAD): Placement {
  const left = cards.left + Math.max(0, Math.ceil(pad.x - area.x * zoom - cards.left));
  const top = cards.top + Math.max(0, Math.ceil(pad.top - area.y * zoom - cards.top));
  const right = Math.ceil(left + (area.x + area.width) * zoom + pad.x);
  const bottom = Math.ceil(top + (area.y + area.height) * zoom + pad.bottom);
  return {
    width: Math.max(cards.width + left - cards.left, right),
    height: Math.max(cards.height + top - cards.top, bottom),
    left,
    top,
    // A card grows to both sides only while the cards decide where the world is.
    centred: cards.centred && left === cards.left,
  };
}

/** A thing as the page's data names it, with the channel its frame talks on. */
export type Placed = { thing: Thing; channel: string };

const CHANNEL = /^[A-Za-z0-9_-]{16,64}$/;
const isPlace = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && Math.abs(value) <= MAX_PLACE;
const isWidth = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_BOX;

const PLACES = ['before', 'after', 'first', 'last'] as const;

const isReadValue = (value: unknown): value is ReadValue =>
  value === null ||
  typeof value === 'string' ||
  typeof value === 'boolean' ||
  (typeof value === 'number' && Number.isFinite(value));

/** A detached copy's literals as the server wrote them; the server checks them again on Put back. */
const isRecordedList = (value: unknown): value is Recorded[] =>
  Array.isArray(value) &&
  value.every(
    (one) =>
      isRecord(one) &&
      typeof one.element === 'number' &&
      Number.isInteger(one.element) &&
      one.element >= 0 &&
      (typeof one.slot === 'string' || typeof one.slot === 'number') &&
      typeof one.expression === 'string' &&
      isReadValue(one.value),
  );

/**
 * The marks a thing carries (plan 31): where it came from in the page (with the copy of its lists
 * it was, FX4, the whitespace it left with and the names of the kit import there), the variant it
 * shows, the element a detached copy was taken from, and that its box hugs what it holds.
 */
function marksOf(
  home: unknown,
  variant: unknown,
  origin: unknown,
  fit: unknown,
): Pick<Thing, 'home' | 'variant' | 'origin' | 'fit'> {
  const marks: Pick<Thing, 'home' | 'variant' | 'origin' | 'fit'> = {};
  // An origin that does not read is left out: the thing offers no Put back then.
  if (isRecord(origin) && typeof origin.id === 'string' && isRecordedList(origin.reads)) {
    marks.origin = { id: origin.id, reads: origin.reads };
  }
  if (fit === true) marks.fit = true;
  if (isRecord(home) && typeof home.anchor === 'string') {
    const place = PLACES.find((one) => one === home.place);
    // A path that does not read leaves no home: Put back would go beside the template, not a copy.
    const path = home.path === undefined ? {} : isPath(home.path) ? { path: home.path } : null;
    // A gap that does not read is left out: Put back reads the whitespace from the page then.
    const gap = gapOf(home.gap);
    const spaced = gap === undefined ? {} : { gap };
    // Names that do not read are left out too: Put back writes a name in its sorted place then.
    const imported = importedOf(home.imported);
    const named = imported === undefined ? {} : { imported };
    if (place && path) marks.home = { anchor: home.anchor, place, ...path, ...spaced, ...named };
  }
  if (isRecord(variant) && typeof variant.request === 'string' && isPlace(variant.index)) {
    marks.variant = { request: variant.request, index: variant.index };
  }
  return marks;
}

/** The things the server wrote into the page (`data-board`); one that does not read is left out. */
export function boardData(text: string | undefined): Placed[] {
  let read: unknown;
  try {
    read = JSON.parse(text ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(read)) return [];
  const seen = new Set<string>();
  const placed: Placed[] = [];
  for (const one of read) {
    if (!isRecord(one)) continue;
    const { name, x, y, box, card, channel, home, variant, origin, fit } = one;
    if (typeof name !== 'string' || !THING_NAME.test(name) || seen.has(name)) continue;
    if (!isPlace(x) || !isPlace(y) || !isWidth(box) || !isWidth(card)) continue;
    if (typeof channel !== 'string' || !CHANNEL.test(channel)) continue;
    seen.add(name);
    const marks = marksOf(home, variant, origin, fit);
    placed.push({ thing: { name, x, y, box, card, ...marks }, channel });
  }
  return placed;
}
