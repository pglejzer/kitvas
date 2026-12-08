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
// and the ground the element stood on, which the board paints behind it (ADR 0149).

import { MAX_BOX, THING_NAME } from '../../../src/shared/values/board.ts';
import {
  type FrameMessage,
  MAX_REACH,
  type Reach,
  type ThingShown,
} from '../../channel/protocol.ts';
import { groundUnder } from './ground.ts';

/**
 * The thing an address asks for, its box's width and whether the box hugs what it holds (`fit`);
 * `undefined` for any other address.
 */
export function thingOf(search: string): { name: string; box: number; fit: boolean } | undefined {
  const query = new URLSearchParams(search);
  const name = query.get('thing');
  const box = Number(query.get('box'));
  if (name === null || !THING_NAME.test(name)) return undefined;
  const fit = query.get('fit') === '1';
  return Number.isInteger(box) && box >= 1 && box <= MAX_BOX ? { name, box, fit } : undefined;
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
};

export function createThing({ channel, post, box, fit }: ThingDeps): ThingFrame {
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
    // The thing's root as the page draws it (ADR 0104): the first marked element of its document.
    const found = thing === 'shown' ? document.querySelector<HTMLElement>('[data-ks]') : null;
    // A new render has a new root: the observer watches the one shown.
    if (found !== watched) {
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
    clear.textContent = CLEAR_AROUND;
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
      held: sizeOf(found.firstElementChild?.getBoundingClientRect()),
      ground,
    });
  }

  return { measure };
}
