// One thing of the board in a frame (plan 30, C5). A frame of the version's build asked for one
// thing (`?thing=<Name>&box=<px>`) draws that thing alone (the entry, `src/render/domain/mount.ts`,
// marks `<html data-thing="shown|missing|threw">`). Here the body is the thing's box wide (with
// `fit`, as wide as what it holds and at most the box: a component from the palette) and keeps
// `MAX_REACH` of room on every side, so the box's top left is at that room's corner and nothing a
// shadow draws runs off the frame; a margin that moves the box from the corner is taken back by
// the body's own (`cornerShift`). The frame tells the studio the box's size and how far its
// shadows and outlines reach past it: after the first render, after every render and build taken
// in place, and whenever the box changes size. The page cuts the frame down to that
// (`client/studio/board/`). A thing the page cannot draw tells a box of no width. With the box go
// what the page shows and the size of the element the root holds first (plan 31): the one carried
// into it, which may have a box when the root has none (an absolute child gives it no height),
// and the ground the element stood on, which the board paints behind it (ADR 0149). A thing that
// stands its element in its ancestors (`held=<id>`) is that element alone: the first node the
// element drew is the root, marked (`HELD_MARK`), and everything else the thing draws is hidden
// as the spare picture hides it (`onlyCss`).

import { MAX_BOX, THING_NAME } from '../../../src/shared/values/board.ts';
import { isId } from '../../channel/guards.ts';
import {
  type FrameMessage,
  MAX_REACH,
  type Reach,
  type ThingShown,
} from '../../channel/protocol.ts';
import { fiberOf, propsOf } from '../edit/copy-reads.ts';
import { groundUnder } from './ground.ts';
import { onlyCss } from './only.ts';

/**
 * The thing an address asks for, its box's width, whether the box hugs what it holds (`fit`) and
 * the element it holds in its ancestors (`held`); `undefined` for any other address.
 */
export function thingOf(
  search: string,
): { name: string; box: number; fit: boolean; held?: string } | undefined {
  const query = new URLSearchParams(search);
  const name = query.get('thing');
  const box = Number(query.get('box'));
  const held = query.get('held');
  if (name === null || !THING_NAME.test(name)) return undefined;
  // Only an element id, so it never leaves the quotes of a rule.
  if (held !== null && !isId(held)) return undefined;
  const fit = query.get('fit') === '1';
  if (!Number.isInteger(box) || box < 1 || box > MAX_BOX) return undefined;
  return held === null ? { name, box, fit } : { name, box, fit, held };
}

/** Four sides: a rectangle's edges in the frame's viewport, or how far something goes past them. */
export type Edges = { top: number; right: number; bottom: number; left: number };

/** An element's computed outline: its style, and its width and offset in pixels. */
export type Outline = { style: string; width: number; offset: number };

const NONE: Reach = { top: 0, right: 0, bottom: 0, left: 0 };

/** The lengths in pixels of one shadow of a computed `box-shadow`, in the order written. */
const PIXELS = /(-?[0-9.]+(?:e-?[0-9]+)?)px/g;

/**
 * How far an element's own paint goes past its border box on each side: its outer shadows (a
 * computed `box-shadow`, whose colour has no pixels in it) and its outline (its width plus its
 * offset, nothing for the style `none`).
 */
export function paintOut(shadow: string, outline: Outline): Edges {
  const out = { ...NONE };
  // Shadows are split at the commas outside a colour's brackets.
  for (const one of shadow.split(/,(?![^(]*\))/)) {
    if (one.includes('inset')) continue;
    const [x = 0, y = 0, blur = 0, spread = 0] = [...one.matchAll(PIXELS)].map((match) =>
      Number(match[1]),
    );
    const grow = Math.max(0, blur) + spread;
    out.top = Math.max(out.top, grow - y);
    out.right = Math.max(out.right, grow + x);
    out.bottom = Math.max(out.bottom, grow + y);
    out.left = Math.max(out.left, grow - x);
  }
  if (outline.style !== 'none') {
    const ring = outline.width + outline.offset;
    out.top = Math.max(out.top, ring);
    out.right = Math.max(out.right, ring);
    out.bottom = Math.max(out.bottom, ring);
    out.left = Math.max(out.left, ring);
  }
  return out;
}

/**
 * How far what the box holds draws past the box: each element's rectangle grown by its own paint,
 * measured from the box's edges, in whole pixels from 0 to `MAX_REACH`.
 */
export function reachOf(box: Edges, drawn: Iterable<{ rect: Edges; out: Edges }>): Reach {
  const reach = { ...NONE };
  for (const { rect, out } of drawn) {
    reach.top = Math.max(reach.top, box.top - (rect.top - out.top));
    reach.right = Math.max(reach.right, rect.right + out.right - box.right);
    reach.bottom = Math.max(reach.bottom, rect.bottom + out.bottom - box.bottom);
    reach.left = Math.max(reach.left, box.left - (rect.left - out.left));
  }
  const keep = (value: number): number =>
    Number.isFinite(value) ? Math.min(MAX_REACH, Math.max(0, Math.ceil(value))) : 0;
  return {
    top: keep(reach.top),
    right: keep(reach.right),
    bottom: keep(reach.bottom),
    left: keep(reach.left),
  };
}

/** What the page shows of its thing, by the entry's mark on `<html>` (`data-thing`). */
export const shownOf = (mark: string | undefined): ThingShown =>
  mark === 'shown' || mark === 'threw' ? mark : 'missing';

/** A box's size in whole pixels, rounded up; nothing for an element that is not there. */
export const sizeOf = (rect: { width: number; height: number } | undefined) => ({
  width: rect === undefined ? 0 : Math.ceil(rect.width),
  height: rect === undefined ? 0 : Math.ceil(rect.height),
});

/** The body's margin across and down, which holds the root at the room's corner. */
export type Shift = { x: number; y: number };

/**
 * The body's margin that puts the root's box back at the room's corner. A margin of the root, or
 * one of the element it holds first that goes through it, moves the box from there, and the page
 * would cut the frame beside it. `rect` is the root as it stands with the margin `was` on the body.
 */
export function cornerShift(rect: Pick<Edges, 'top' | 'left'>, was: Shift): Shift {
  return { x: was.x - (rect.left - MAX_REACH), y: was.y - (rect.top - MAX_REACH) };
}

/** The root and every element in it that has a box, each with its rectangle and its own paint. */
function* drawnOf(root: Element): Generator<{ rect: Edges; out: Edges }> {
  for (const element of [root, ...root.querySelectorAll('*')]) {
    const rect = element.getBoundingClientRect();
    // An element that is not drawn (`display: none`) has a box of nothing at the page's corner.
    if (rect.width === 0 && rect.height === 0) continue;
    const style = getComputedStyle(element);
    const outline: Outline = {
      style: style.outlineStyle,
      width: Number.parseFloat(style.outlineWidth) || 0,
      offset: Number.parseFloat(style.outlineOffset) || 0,
    };
    yield { rect, out: paintOut(style.boxShadow, outline) };
  }
}

/** Marks what holds a thing's root. */
const AROUND = 'data-kitvas-around';
/** The page's own rule that clears what is marked, so its ground can be read with the rule off. */
export const CLEAR_AROUND = `[${AROUND}]{background:transparent!important}`;

/**
 * A thing on the board is its element alone, as a layer on a design tool's canvas: what holds its
 * root (the kit's providers, the body, the page) is marked, and `CLEAR_AROUND` paints no
 * background behind it. The board paints the ground the element stood on (ADR 0149).
 */
export function clearAround(root: HTMLElement): void {
  for (let at = root.parentElement; at !== null; at = at.parentElement) at.setAttribute(AROUND, '');
}

/** Marks the node a thing shows as its held element. */
export const HELD_MARK = 'data-kitvas-held';

/**
 * The first node the element `held` drew, wherever its component put the id (its root, a node
 * inside, or none): the first node of the page whose fibers lead up to one that carries the id.
 * It uses nothing but `fiberOf` and `propsOf` at run time: the carry sweep hands it to a browser
 * as written.
 */
export function drawnBy(held: string): HTMLElement | null {
  for (const node of document.body.querySelectorAll<HTMLElement>('*')) {
    for (let at = fiberOf(node); at; at = at.return ?? null) {
      if (propsOf(at)?.['data-ks'] === held) return node;
    }
  }
  return null;
}

export type ThingFrame = {
  /** Tells the box now: after a render, a state, other options or a build taken in place. */
  measure(): void;
};

export type ThingDeps = {
  channel: string;
  post(message: FrameMessage): void;
  box: number;
  /** The box hugs what it holds, at most `box` wide (a component from the palette). */
  fit: boolean;
  /** The element the thing stands in its ancestors: the first node it drew is the root, alone. */
  held?: string;
};

export function createThing({ channel, post, box, fit, held }: ThingDeps): ThingFrame {
  const root = document.documentElement;
  // Inline, so the kit's own rules for the body do not move the box from the room's corner. The
  // page never scrolls: what it would scroll to is cut off by the studio all the same.
  root.style.setProperty('overflow', 'hidden');
  const body = document.body.style;
  body.setProperty('box-sizing', 'content-box');
  body.setProperty('margin', '0');
  body.setProperty('padding', `${MAX_REACH}px`);
  body.setProperty(fit ? 'max-width' : 'width', `${box}px`);
  if (fit) body.setProperty('width', 'fit-content');
  const clear = document.createElement('style');
  (document.head ?? root).append(clear);
  const cleared =
    held === undefined ? CLEAR_AROUND : `${CLEAR_AROUND}${onlyCss([`[${HELD_MARK}]`])}`;

  let watched: HTMLElement | null = null;
  let shift: Shift = { x: 0, y: 0 };
  let frame = 0;
  const sizes =
    typeof ResizeObserver === 'function'
      ? new ResizeObserver(() => {
          // At most once a frame, however many changes the observer saw.
          if (frame !== 0) return;
          frame = requestAnimationFrame(() => {
            frame = 0;
            measure();
          });
        })
      : null;

  function measure(): void {
    const thing = shownOf(root.dataset.thing);
    // The thing's root as the page draws it (ADR 0104): the first marked element of its document,
    // or the first node the element it holds drew.
    const found =
      thing !== 'shown'
        ? null
        : held === undefined
          ? document.querySelector<HTMLElement>('[data-ks]')
          : drawnBy(held);
    // A new render has a new root: the observer watches the one shown, and only it is marked.
    if (found !== watched) {
      watched?.removeAttribute(HELD_MARK);
      if (watched) sizes?.unobserve(watched);
      if (found) sizes?.observe(found);
      watched = found;
    }
    if (!found) {
      const none = sizeOf(undefined);
      const nothing = { reach: NONE, thing, held: none, ground: null };
      post({ kitvas: 1, channel, type: 'box', ...none, ...nothing });
      return;
    }
    // Read with the rule off, so the ground is the page's; cleared again before the page paints.
    clear.textContent = '';
    const ground = groundUnder(found);
    clearAround(found);
    if (held !== undefined) found.setAttribute(HELD_MARK, '');
    clear.textContent = cleared;
    shift = cornerShift(found.getBoundingClientRect(), shift);
    body.setProperty('margin', `${shift.y}px 0 0 ${shift.x}px`);
    const rect = found.getBoundingClientRect();
    post({
      kitvas: 1,
      channel,
      type: 'box',
      ...sizeOf(rect),
      reach: reachOf(rect, drawnOf(found)),
      thing,
      // The element: the root's first child, or the held element itself.
      held: sizeOf(held === undefined ? found.firstElementChild?.getBoundingClientRect() : rect),
      ground,
    });
  }

  return { measure };
}
