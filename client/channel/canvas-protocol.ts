// The editor screen's canvas messages between the draft page and a prototype frame (plan 15, C1).
// They work in Preview and in Edit. A frame takes the pointer and the keys while the person is over
// it, so it forwards what belongs to the screen: the zoom wheel (Ctrl or Cmd with the wheel, and a
// pinch, which arrives as one), Space for panning, and the screen's own keys. The page asks where
// an element is, for "zoom to selection", and where the sections are, for the board's snapping
// (plan 31); a frame that scrolls tells the section at the top of its view, so the other width
// cards scroll to the same place. `protocol.ts` hands these types to its parsers.

import { isRecord as isObject } from '../../src/shared/values/guards.ts';
import { MAX_LIST_PLACE } from '../../src/shared/values/paths.ts';
import { isCount, isId, itemUpTo } from './guards.ts';

/** The screen's keys, the same in the page and in a frame (`shellKeyOf`). */
export const SHELL_KEYS = [
  'fit',
  'selection',
  'actual',
  'fold-left',
  'fold-right',
  'fold-both',
  'shortcuts',
  'view-back',
] as const;
export type ShellKey = (typeof SHELL_KEYS)[number];

/** What `shellKeyOf` reads of a keyboard event; a plain object in tests. */
export type ShellKeyLike = {
  key: string;
  code: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
};

/**
 * The screen key an event is, or `null`:
 * - Shift+1 fits the card to the canvas, Shift+2 zooms to the selection (by `code`, so the
 *   shifted character of the keyboard layout does not matter);
 * - Ctrl/Cmd+0 is 100 %;
 * - `[` and `]` fold the left and the right panel, Ctrl/Cmd+\ folds or opens both;
 * - `?` opens the list of shortcuts;
 * - Alt+Left goes back to the view before the last jump (plan 31), by `code`, as Alt changes
 *   `key` on a Mac. Alt with any other key is no screen key.
 * The caller skips events typed into a field.
 */
export function shellKeyOf(event: ShellKeyLike): ShellKey | null {
  const command = event.ctrlKey || event.metaKey;
  if (event.altKey) {
    return !command && !event.shiftKey && event.code === 'ArrowLeft' ? 'view-back' : null;
  }
  if (command) {
    if (event.shiftKey) return null;
    if (event.key === '0') return 'actual';
    if (event.key === '\\') return 'fold-both';
    return null;
  }
  if (event.shiftKey && event.code === 'Digit1') return 'fit';
  if (event.shiftKey && event.code === 'Digit2') return 'selection';
  if (event.key === '?') return 'shortcuts';
  if (event.shiftKey) return null;
  if (event.key === '[') return 'fold-left';
  if (event.key === ']') return 'fold-right';
  return null;
}

type Head = { kitvas: 1; channel: string };

/** A box in the frame's viewport, in CSS pixels. */
export type FrameBox = { x: number; y: number; width: number; height: number };

/** Where an element is, and how wide the ancestors its own function draws it in are (`roomOf`). */
export type LocatedBox = FrameBox & { room: number };

/**
 * Where the view's top stands in a section (plan 31): the section's root, and how far the view's
 * top is below the root's top as a share of its height, −1 to 1.
 */
export type SectionAnchor = { id: string; share: number };

/** A frame answers at most this many section roots. */
export const MAX_SECTIONS = 50;

export type CanvasFrameMessage = Head &
  (
    | /** Ctrl/Cmd+wheel or a pinch over the frame; `x`, `y` in the frame's viewport pixels. */
    {
        type: 'zoom-wheel';
        x: number;
        y: number;
        deltaY: number;
      } /** Space went down or up while the frame had the keys (Edit mode only, not in a field). */
    | {
        type: 'space';
        down: boolean;
      } /** A screen key pressed while the frame had the keys, not in a field. */
    | {
        type: 'shell-key';
        key: ShellKey;
      } /** The answer to `locate`: the element scrolled into view, or `null` when it is not there. */
    | { type: 'located'; request: number; box: LocatedBox | null }
    /**
     * The page in the frame scrolled; `ratio` 0 is the top, 1 the bottom (compare scrolls both),
     * and `anchor` the section at the top of the view, when the view meets one. `hand`: the
     * person moved it, by a wheel, a finger, a key or a press on a link to a place on the page.
     */
    | { type: 'scrolled'; ratio: number; anchor?: SectionAnchor; hand?: true }
    /** The answer to `sections`: the section roots the view meets, each box cut to the view. */
    | { type: 'section-boxes'; request: number; boxes: { id: string; box: FrameBox }[] }
  );

export type CanvasStudioMessage = Head &
  /**
   * Where an element is. `item` names one copy of a list item (the first without it);
   * `scroll: false` asks for the box as it is, without bringing the element into view.
   */
  (
    | { type: 'locate'; request: number; id: string; item?: number; scroll?: boolean }
    /** The canvas zoom, so the frame keeps its element labels one size on the screen. */
    | { type: 'zoom'; value: number }
    /**
     * Scroll the page in the frame: `anchor`'s section to the same place of the view, or to
     * `ratio` (0 top, 1 bottom) where the page has no such section, as the other side of a compare.
     */
    | { type: 'scroll-to'; ratio: number; anchor?: SectionAnchor }
    /** Where the section roots of the page are now (`section-boxes` answers). */
    | { type: 'sections'; request: number }
  );

export const CANVAS_FRAME_TYPES = new Set([
  'zoom-wheel',
  'space',
  'shell-key',
  'located',
  'scrolled',
  'section-boxes',
]);
export const CANVAS_STUDIO_TYPES = new Set(['locate', 'zoom', 'scroll-to', 'sections']);
/** A `zoom` value outside this is refused (the canvas keeps 0.1 to 4). */
export const MIN_SCALE = 0.05;
export const MAX_SCALE = 8;

/** Frame coordinates and sizes stay inside this, in CSS pixels. */
export const MAX_CANVAS_PX = 100_000;
/** A wheel step larger than this is cut to it. */
export const MAX_DELTA = 10_000;

type Loose = Record<string, unknown>;

const isCoordinate = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= MAX_CANVAS_PX;
const isSize = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_CANVAS_PX;
const isRequest = isCount;
/** Which copy of a list item: a list is never longer than this on a page worth drawing. */
const isItem = itemUpTo(MAX_LIST_PLACE);
const isRatio = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;
const isShellKey = (value: unknown): value is ShellKey =>
  typeof value === 'string' && (SHELL_KEYS as readonly string[]).includes(value);

/** A box as a message carries it: `null` for none, `undefined` for one that is no box. */
export function frameBox(value: unknown): FrameBox | null | undefined {
  if (value === null) return null;
  if (!isObject(value)) return undefined;
  const { x, y, width, height } = value;
  if (!isCoordinate(x) || !isCoordinate(y) || !isSize(width) || !isSize(height)) return undefined;
  return { x, y, width, height };
}

/** A scroll's `anchor`: none is fine; one that is there is a section's id and a share, −1 to 1. */
function anchorField(value: unknown): { anchor?: SectionAnchor } | undefined {
  if (value === undefined) return {};
  if (!isObject(value)) return undefined;
  const { id, share } = value;
  if (!isId(id) || typeof share !== 'number' || !Number.isFinite(share)) return undefined;
  return Math.abs(share) <= 1 ? { anchor: { id, share } } : undefined;
}

/** The section roots of a `section-boxes`, at most `MAX_SECTIONS`; `undefined` for a bad one. */
function sectionList(value: unknown): { id: string; box: FrameBox }[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_SECTIONS) return undefined;
  const list: { id: string; box: FrameBox }[] = [];
  for (const one of value) {
    if (!isObject(one) || !isId(one.id)) return undefined;
    const box = frameBox(one.box);
    if (!box) return undefined;
    list.push({ id: one.id, box });
  }
  return list;
}

/** A canvas message from a frame, already known to be on `channel`; `undefined` for a bad one. */
export function parseCanvasFrame(message: Loose, channel: string): CanvasFrameMessage | undefined {
  const head: Head = { kitvas: 1, channel };
  switch (message.type) {
    case 'zoom-wheel': {
      const { x, y, deltaY } = message;
      if (!isCoordinate(x) || !isCoordinate(y)) return undefined;
      if (typeof deltaY !== 'number' || !Number.isFinite(deltaY)) return undefined;
      const cut = Math.max(-MAX_DELTA, Math.min(MAX_DELTA, deltaY));
      return { ...head, type: 'zoom-wheel', x, y, deltaY: cut };
    }
    case 'space':
      return typeof message.down === 'boolean'
        ? { ...head, type: 'space', down: message.down }
        : undefined;
    case 'shell-key':
      return isShellKey(message.key) ? { ...head, type: 'shell-key', key: message.key } : undefined;
    case 'located': {
      const { request } = message;
      const at = frameBox(message.box);
      if (!isRequest(request) || at === undefined) return undefined;
      if (at === null) return { ...head, type: 'located', request, box: null };
      const room = isObject(message.box) ? message.box.room : undefined;
      return isSize(room) ? { ...head, type: 'located', request, box: { ...at, room } } : undefined;
    }
    case 'scrolled': {
      const anchor = anchorField(message.anchor);
      if (!isRatio(message.ratio) || !anchor) return undefined;
      const hand = message.hand === true ? { hand: true as const } : {};
      return { ...head, type: 'scrolled', ratio: message.ratio, ...anchor, ...hand };
    }
    case 'section-boxes': {
      const { request } = message;
      const boxes = sectionList(message.boxes);
      if (!isRequest(request) || !boxes) return undefined;
      return { ...head, type: 'section-boxes', request, boxes };
    }
    default:
      return undefined;
  }
}

/** A canvas message from the page, already known to be on `channel`; `undefined` for a bad one. */
export function parseCanvasStudio(
  message: Loose,
  channel: string,
): CanvasStudioMessage | undefined {
  if (message.type === 'zoom') {
    const { value } = message;
    const fine =
      typeof value === 'number' &&
      Number.isFinite(value) &&
      value >= MIN_SCALE &&
      value <= MAX_SCALE;
    return fine ? { kitvas: 1, channel, type: 'zoom', value } : undefined;
  }
  if (message.type === 'scroll-to') {
    const anchor = anchorField(message.anchor);
    if (!isRatio(message.ratio) || !anchor) return undefined;
    return { kitvas: 1, channel, type: 'scroll-to', ratio: message.ratio, ...anchor };
  }
  if (message.type === 'sections') {
    const { request } = message;
    return isRequest(request) ? { kitvas: 1, channel, type: 'sections', request } : undefined;
  }
  if (message.type !== 'locate') return undefined;
  const { request, id, item, scroll } = message;
  if (!isRequest(request) || !isId(id)) return undefined;
  if (item !== undefined && !isItem(item)) return undefined;
  if (scroll !== undefined && typeof scroll !== 'boolean') return undefined;
  return {
    kitvas: 1,
    channel,
    type: 'locate',
    request,
    id,
    ...(item === undefined ? {} : { item }),
    ...(scroll === undefined ? {} : { scroll }),
  };
}

/** Whether a page message is a canvas one (the frame runtime routes it to `canvas.ts`). */
export function isCanvasStudio(message: { type: string }): message is CanvasStudioMessage {
  return CANVAS_STUDIO_TYPES.has(message.type);
}

/** Whether a frame message is a canvas one (the page routes it to the canvas module). */
export function isCanvasFrame(message: { type: string }): message is CanvasFrameMessage {
  return CANVAS_FRAME_TYPES.has(message.type);
}
