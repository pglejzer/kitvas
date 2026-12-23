// Messages between a studio page and a prototype frame. Both sides check every message they get.
// Nothing secret goes through here: the channel id only tells two frames on one page apart.
// The example frames of the kit page only send `example`; the studio sends them nothing. A frame
// that draws one thing of the board (plan 30, `frame/page/thing.ts`) also sends `box`, with what
// its page shows and the size of what its root holds (plan 31).
// The editor's messages are in `edit-protocol.ts` and the editor screen's canvas messages in
// `canvas-protocol.ts`; the two parsers here hand them over.

import { isRecord as isObject } from '../../src/shared/values/guards.ts';
import {
  MAX_OPTIONS,
  OPTION_ID,
  OPTION_VALUE,
  type OptionChoice,
} from '../../src/shared/values/options.ts';
import {
  CANVAS_FRAME_TYPES,
  CANVAS_STUDIO_TYPES,
  type CanvasFrameMessage,
  type CanvasStudioMessage,
  parseCanvasFrame,
  parseCanvasStudio,
} from './canvas-protocol.ts';
import {
  EDIT_FRAME_TYPES,
  EDIT_STUDIO_TYPES,
  type EditFrameMessage,
  type EditStudioMessage,
  parseEditFrame,
  parseEditStudio,
} from './edit-protocol.ts';
import { type Ground, groundIn, isCount, isText, itemUpTo, ours } from './guards.ts';
import {
  LIVE_FRAME_TYPES,
  LIVE_STUDIO_TYPES,
  type LiveFrameMessage,
  type LiveStudioMessage,
  parseLiveFrame,
  parseLiveStudio,
} from './live-protocol.ts';

/** `#kitvas=<channel>&studio=<port>` at the end of a frame's address turns the channel on. */
const HASH =
  /^#kitvas=([A-Za-z0-9_-]{16,64})&studio=([1-9][0-9]{0,4})(?:&scroll=([0-9]{1,7}),([0-9]{1,7}))?$/;
const ELEMENT_ID = /^[A-Za-z0-9_.:/-]{1,200}$/;
const STATE_ID = /^[a-z][a-z0-9-]{0,62}$/;
/** The name of a build's draft script (ADR 0102). */
export const SCRIPT_NAME = /^[0-9a-f]{16}$/;
/** A computed colour as `getComputedStyle` writes it: `rgb(…)`, `oklch(…)`, `color(srgb …)`. */
const GROUND = /^(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([0-9a-z.,%/ +-]{1,80}\)$/;

export const MAX_ITEMS = 2000;
export const MAX_TEXT = 200;
export const MAX_STYLE = 600;
/** The largest width or height, in CSS pixels, a message may carry. */
export const MAX_SIZE = 1e6;
/** The most elements one `flash` names: more rings at once than this point at nothing. */
export const MAX_FLASH = 24;

/** The most linked elements one `links` names. */
export const MAX_LINKS = 200;

/** The longest address a `press` carries. */
const MAX_HREF = 2000;

/** An address of the prototype itself, `/…`; `//host` and `https:` are another site's. */
export const isPageAddress = (href: string): boolean =>
  href.startsWith('/') && !href.startsWith('//');

/** The elements one `flash` names: each id once, the first `MAX_FLASH` (a longer list is refused). */
export function flashIds(ids: readonly string[]): string[] {
  return [...new Set(ids)].slice(0, MAX_FLASH);
}

export type Tone = 'changed' | 'added';
export type Mark = { id: string; label: string; tone: Tone };
export type ElementSnapshot = {
  id: string;
  width: number;
  height: number;
  text: string;
  style: string;
};

/**
 * How a frame answers a `swap` whose build is not in its page (ADR 0058). `held`: a gesture runs,
 * and the frame says `free` when it ends. `free`: the studio may ask again. `failed`: the frame
 * cannot take the build in place, so the studio loads the page again.
 */
export const SWAP_STEPS = ['held', 'free', 'failed'] as const;
export type SwapStep = (typeof SWAP_STEPS)[number];

/**
 * How far a shadow or an outline goes past a thing's box, each side in whole CSS pixels. A thing's
 * frame keeps this much room around the box, so nothing of it is cut that the page shows.
 */
export const MAX_REACH = 64;
export type Reach = { top: number; right: number; bottom: number; left: number };

/**
 * What a thing's page shows (`<html data-thing>`, `src/render/domain/mount.ts`): the thing, nothing
 * from a build that lacks it (`missing`), or nothing since its render threw (`threw`, plan 31).
 */
export const THING_SHOWN = ['shown', 'missing', 'threw'] as const;
export type ThingShown = (typeof THING_SHOWN)[number];

export type FrameMessage =
  /**
   * `live`: the build a `swap` asked for is in the page now; absent after a load. `choice`: the
   * values of the version's options the page shows (`{}` for a version with none). `ground`: the
   * colour the page paints its canvas with, absent when it paints none (`page/ground.ts`).
   */
  | {
      kitvas: 1;
      channel: string;
      type: 'ready';
      state: string;
      choice: OptionChoice;
      live?: number;
      ground?: string;
    }
  | { kitvas: 1; channel: string; type: 'elements'; request: number; items: ElementSnapshot[] }
  | {
      kitvas: 1;
      channel: string;
      type: 'shown';
      state: string;
      choice: OptionChoice;
      ground?: string;
    }
  | { kitvas: 1; channel: string; type: 'example'; shown: boolean; height: number }
  /**
   * The answer to a `swap` that did not end in `ready`, and to every `leave`. `scroll`: where the
   * page is scrolled, sent with `failed` so the page loaded again opens there.
   */
  | { kitvas: 1; channel: string; type: 'swap'; live: number; step: SwapStep; scroll?: Scroll }
  /**
   * A thing's frame: the size of the thing's box and how far it draws past it, what its page shows
   * (`thing`), the size of the box around the elements its root holds (`held`, plan 31: the
   * element carried into it), and what the board paints behind it (`ground`, ADR 0149). A thing
   * the page does not draw tells boxes of no width.
   */
  | {
      kitvas: 1;
      channel: string;
      type: 'box';
      width: number;
      height: number;
      reach: Reach;
      thing: ThingShown;
      held: { width: number; height: number };
      ground: Ground | null;
    }
  /**
   * A press in a player's frame (the page does not hear it): on the linked element `id`, or on a
   * link to the address `href`.
   */
  | { kitvas: 1; channel: string; type: 'press'; id: string }
  | { kitvas: 1; channel: string; type: 'press'; href: string }
  | EditFrameMessage
  | CanvasFrameMessage
  | LiveFrameMessage;

/** The studio's theme as a frame hears it: the one that shows, never "system". */
export const FRAME_THEMES = ['light', 'dark'] as const;
export type FrameTheme = (typeof FRAME_THEMES)[number];

/** The studio's accents (the same words as `VIEW_ACCENTS` of the settings). */
export const FRAME_ACCENTS = ['copper', 'teal', 'coral', 'rose'] as const;
export type FrameAccent = (typeof FRAME_ACCENTS)[number];

export type StudioMessage =
  | { kitvas: 1; channel: string; type: 'measure'; request: number }
  /** The studio's theme and accent, by name: the frame's own table has the colours. */
  | { kitvas: 1; channel: string; type: 'tones'; theme: FrameTheme; accent: FrameAccent }
  /** A change was just applied to these elements: a ring flashes once on each (ADR 0057). */
  | { kitvas: 1; channel: string; type: 'flash'; ids: string[] }
  | { kitvas: 1; channel: string; type: 'state'; state: string }
  /** Show these values of the options; the frame keeps the state it shows (plan 25). */
  | { kitvas: 1; channel: string; type: 'options'; choice: OptionChoice }
  | { kitvas: 1; channel: string; type: 'marks'; marks: Mark[] }
  /**
   * Take the build on disk into the page as it is, without loading the page again (ADR 0058).
   * `live` numbers the build; the frame answers `ready` with it, or `swap` with a step. `script`
   * names the build's draft script (ADR 0102): a page whose render came from it takes the sheet.
   */
  | { kitvas: 1; channel: string; type: 'swap'; live: number; script?: string }
  /**
   * The page is about to be loaded again for build `live`: the frame answers at once with `swap`,
   * `failed` and its scroll. A type of its own: a frame built by an older kitvas ignores it, while
   * a field on `swap` would make it take its own version's files.
   */
  | { kitvas: 1; channel: string; type: 'leave'; live: number }
  /** The elements whose press leads to another screen: the frame catches a press on them. */
  | { kitvas: 1; channel: string; type: 'links'; ids: string[] }
  | EditStudioMessage
  | CanvasStudioMessage
  | LiveStudioMessage;

/** How far a page is scrolled, in CSS pixels. */
export type Scroll = { x: number; y: number };

/** The farthest scroll, in CSS pixels, a message or an address may carry. */
export const MAX_SCROLL = 1e6;

/** A scroll as whole, non-negative numbers within `MAX_SCROLL`; `undefined` for anything else. */
export function cleanScroll(x: unknown, y: unknown): Scroll | undefined {
  if (typeof x !== 'number' || typeof y !== 'number') return undefined;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return undefined;
  const clamp = (value: number): number => Math.min(MAX_SCROLL, Math.max(0, Math.round(value)));
  return { x: clamp(x), y: clamp(y) };
}

/** `scroll`, when given, makes the page open there (`&scroll=<x>,<y>`). */
export function frameHash(channel: string, studioPort: number, scroll?: Scroll): string {
  const base = `#kitvas=${channel}&studio=${studioPort}`;
  const where = scroll ? cleanScroll(scroll.x, scroll.y) : undefined;
  return where ? `${base}&scroll=${where.x},${where.y}` : base;
}

export function readHash(
  hash: string,
): { channel: string; studioPort: number; scroll?: Scroll } | undefined {
  const match = HASH.exec(hash);
  if (!match?.[1] || !match[2]) return undefined;
  const studioPort = Number(match[2]);
  if (studioPort > 65535) return undefined;
  const scroll =
    match[3] !== undefined && match[4] !== undefined
      ? cleanScroll(Number(match[3]), Number(match[4]))
      : undefined;
  return scroll ? { channel: match[1], studioPort, scroll } : { channel: match[1], studioPort };
}

/** `hash` with its scroll set to `scroll`; the same when `hash` is no frame hash. */
export function withScroll(hash: string, scroll: Scroll): string {
  const link = readHash(hash);
  return link ? frameHash(link.channel, link.studioPort, scroll) : hash;
}

const isSize = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= MAX_SIZE;

/**
 * A choice as the channel carries it: option ids and value ids of the shared patterns, at most
 * `MAX_OPTIONS` of them. An absent choice is none (`{}`); anything else that is no choice is
 * `undefined`, and the message that holds it is refused.
 */
function choiceOf(value: unknown): OptionChoice | undefined {
  if (value === undefined) return {};
  if (!isObject(value)) return undefined;
  const entries = Object.entries(value);
  if (entries.length > MAX_OPTIONS) return undefined;
  const clean: OptionChoice = {};
  for (const [id, one] of entries) {
    if (!OPTION_ID.test(id) || typeof one !== 'string' || !OPTION_VALUE.test(one)) return undefined;
    clean[id] = one;
  }
  return clean;
}

function snapshot(value: unknown): ElementSnapshot | undefined {
  if (!isObject(value)) return undefined;
  const { id, width, height, text, style } = value;
  if (typeof id !== 'string' || !ELEMENT_ID.test(id)) return undefined;
  if (!isSize(width) || !isSize(height)) return undefined;
  if (!isText(text, MAX_TEXT) || !isText(style, MAX_STYLE)) return undefined;
  return { id, width, height, text, style };
}

const isReach = itemUpTo(MAX_REACH);

/** Four whole numbers from 0 to `MAX_REACH`; `undefined` for anything else. */
function reachOf(value: unknown): Reach | undefined {
  if (!isObject(value)) return undefined;
  const { top, right, bottom, left } = value;
  if (!isReach(top) || !isReach(right) || !isReach(bottom) || !isReach(left)) return undefined;
  return { top, right, bottom, left };
}

function mark(value: unknown): Mark | undefined {
  if (!isObject(value)) return undefined;
  const { id, label, tone } = value;
  if (typeof id !== 'string' || !ELEMENT_ID.test(id) || !isText(label, 8)) return undefined;
  if (tone !== 'changed' && tone !== 'added') return undefined;
  return { id, label, tone };
}

/** What the studio accepts from a frame; `undefined` for anything else. */
export function parseFrameMessage(data: unknown, channel: string): FrameMessage | undefined {
  const message = ours(data, channel);
  if (!message) return undefined;
  if (typeof message.type === 'string' && EDIT_FRAME_TYPES.has(message.type)) {
    return parseEditFrame(message, channel);
  }
  if (typeof message.type === 'string' && CANVAS_FRAME_TYPES.has(message.type)) {
    return parseCanvasFrame(message, channel);
  }
  if (typeof message.type === 'string' && LIVE_FRAME_TYPES.has(message.type)) {
    return parseLiveFrame(message, channel);
  }
  if (message.type === 'ready' || message.type === 'shown') {
    const { state, live, ground } = message;
    if (typeof state !== 'string' || !STATE_ID.test(state)) return undefined;
    const choice = choiceOf(message.choice);
    if (!choice) return undefined;
    if (ground !== undefined && (typeof ground !== 'string' || !GROUND.test(ground))) {
      return undefined;
    }
    const painted = ground === undefined ? {} : { ground };
    // Only a `ready` that answers a `swap` names a build.
    if (message.type === 'ready' && live !== undefined) {
      if (!isCount(live)) return undefined;
      return { kitvas: 1, channel, type: 'ready', state, choice, live, ...painted };
    }
    return { kitvas: 1, channel, type: message.type, state, choice, ...painted };
  }
  if (message.type === 'swap') {
    const { live } = message;
    const step = SWAP_STEPS.find((name) => name === message.step);
    if (!isCount(live) || !step) return undefined;
    // A scroll that is no number is left out: the answer still counts.
    const scroll = isObject(message.scroll)
      ? cleanScroll(message.scroll.x, message.scroll.y)
      : undefined;
    return scroll
      ? { kitvas: 1, channel, type: 'swap', live, step, scroll }
      : { kitvas: 1, channel, type: 'swap', live, step };
  }
  if (message.type === 'elements') {
    const { request, items } = message;
    if (!isCount(request) || !Array.isArray(items) || items.length > MAX_ITEMS) return undefined;
    const parsed = items.map(snapshot);
    if (parsed.some((item) => item === undefined)) return undefined;
    return { kitvas: 1, channel, type: 'elements', request, items: parsed as ElementSnapshot[] };
  }
  if (message.type === 'example') {
    const { shown, height } = message;
    if (typeof shown !== 'boolean' || !isSize(height)) return undefined;
    return { kitvas: 1, channel, type: 'example', shown, height };
  }
  if (message.type === 'box') {
    const { width, height } = message;
    const reach = reachOf(message.reach);
    const thing = THING_SHOWN.find((one) => one === message.thing);
    const held: Record<string, unknown> = isObject(message.held) ? message.held : {};
    if (!isSize(width) || !isSize(height) || !reach || !thing) return undefined;
    const ground = groundIn(message.ground);
    if (!isSize(held.width) || !isSize(held.height) || ground === undefined) return undefined;
    const inner = { width: held.width, height: held.height };
    return { kitvas: 1, channel, type: 'box', width, height, reach, thing, held: inner, ground };
  }
  if (message.type === 'press') {
    const { id, href } = message;
    if (href !== undefined) {
      if (typeof href !== 'string' || href.length > MAX_HREF || !isPageAddress(href)) {
        return undefined;
      }
      return { kitvas: 1, channel, type: 'press', href };
    }
    return typeof id === 'string' && ELEMENT_ID.test(id)
      ? { kitvas: 1, channel, type: 'press', id }
      : undefined;
  }
  return undefined;
}

/** What a frame accepts from the studio; `undefined` for anything else. */
export function parseStudioMessage(data: unknown, channel: string): StudioMessage | undefined {
  const message = ours(data, channel);
  if (!message) return undefined;
  if (typeof message.type === 'string' && EDIT_STUDIO_TYPES.has(message.type)) {
    return parseEditStudio(message, channel);
  }
  if (typeof message.type === 'string' && CANVAS_STUDIO_TYPES.has(message.type)) {
    return parseCanvasStudio(message, channel);
  }
  if (typeof message.type === 'string' && LIVE_STUDIO_TYPES.has(message.type)) {
    return parseLiveStudio(message, channel);
  }
  if (message.type === 'measure') {
    return isCount(message.request)
      ? { kitvas: 1, channel, type: 'measure', request: message.request }
      : undefined;
  }
  if (message.type === 'state') {
    const { state } = message;
    return typeof state === 'string' && STATE_ID.test(state)
      ? { kitvas: 1, channel, type: 'state', state }
      : undefined;
  }
  if (message.type === 'options') {
    const choice = message.choice === undefined ? undefined : choiceOf(message.choice);
    return choice ? { kitvas: 1, channel, type: 'options', choice } : undefined;
  }
  if (message.type === 'tones') {
    const theme = FRAME_THEMES.find((name) => name === message.theme);
    const accent = FRAME_ACCENTS.find((name) => name === message.accent);
    return theme && accent ? { kitvas: 1, channel, type: 'tones', theme, accent } : undefined;
  }
  if (message.type === 'swap') {
    const { live, script } = message;
    if (!isCount(live)) return undefined;
    // A name that is not one is left out: the build is then taken whole.
    return typeof script === 'string' && SCRIPT_NAME.test(script)
      ? { kitvas: 1, channel, type: 'swap', live, script }
      : { kitvas: 1, channel, type: 'swap', live };
  }
  if (message.type === 'leave') {
    return isCount(message.live)
      ? { kitvas: 1, channel, type: 'leave', live: message.live }
      : undefined;
  }
  if (message.type === 'flash') {
    const { ids } = message;
    if (!Array.isArray(ids) || ids.length > MAX_FLASH) return undefined;
    const checked = ids.filter((id): id is string => typeof id === 'string' && ELEMENT_ID.test(id));
    return checked.length === ids.length
      ? { kitvas: 1, channel, type: 'flash', ids: checked }
      : undefined;
  }
  if (message.type === 'marks') {
    const { marks } = message;
    if (!Array.isArray(marks) || marks.length > MAX_ITEMS) return undefined;
    const parsed = marks.map(mark);
    if (parsed.some((item) => item === undefined)) return undefined;
    return { kitvas: 1, channel, type: 'marks', marks: parsed as Mark[] };
  }
  if (message.type === 'links') {
    const { ids } = message;
    if (!Array.isArray(ids) || ids.length > MAX_LINKS) return undefined;
    const checked = ids.filter((id): id is string => typeof id === 'string' && ELEMENT_ID.test(id));
    return checked.length === ids.length && new Set(checked).size === checked.length
      ? { kitvas: 1, channel, type: 'links', ids: checked }
      : undefined;
  }
  return undefined;
}
