// Panning the canvas (plan 15, task B; plan 31): a plain drag on the empty board, Space and a drag
// with the left or the right button, and the middle button. A left press on the ground (the
// scroller, the sizer, the world's gaps, the board's host) pans once it has gone `MOVE_PX`; one let
// go before is a click, which clears the selection (`edit/select/ground.ts`). A press on a card, a
// thing, a label, a handle or a tool is theirs, and a press whose default another hand prevented
// (Shift in Edit: the selection rectangle, `board/marquee.ts`) is left to it. Space may be held on
// the page or in a frame, which forwards it (`space`). While it is held a shield lies over the
// cards and takes the pointer, so a drag that starts over a frame pans instead of reaching the
// frame. Only the canvas scrolls; the window never does.
//
// The scroll is written once a frame, in `requestAnimationFrame`, from where the press began, so
// nothing of the layout is read while a pan runs; the canvas measures its area when one ends. The
// click a pan ends with is its own: nothing else hears it.

import { MOVE_PX } from '../board/move.ts';
import type { Point } from './zoom.ts';

/** What the pan knows: Space held on the page, Space held in a frame, a drag going on. */
export type PanState = { page: boolean; frame: boolean; dragging: boolean };

/**
 * What the canvas shows for a state. The shield stays up through a drag even when Space was let
 * go first, so the frame under the pointer never gets the rest of the drag.
 */
export function panView(state: PanState): { shield: boolean; cursor: 'grab' | 'grabbing' | null } {
  const held = state.page || state.frame;
  if (state.dragging) return { shield: true, cursor: 'grabbing' };
  return { shield: held, cursor: held ? 'grab' : null };
}

/** The parts of a key event's target the check reads. */
export type KeyTarget = { tagName?: string; isContentEditable?: boolean } | null;

/** Space belongs to the element: typing in a field, or pressing a button, a link or a summary. */
export function keepsSpace(target: KeyTarget): boolean {
  if (!target) return false;
  if (target.isContentEditable === true) return true;
  const tag = (target.tagName ?? '').toUpperCase();
  return ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A', 'SUMMARY'].includes(tag);
}

/** The parts of the canvas that are its ground: the scroll box, its sizer, the world's gaps. */
const GROUND: readonly string[] = ['scroll', 'sizer', 'world'];

/**
 * A press or a click here is on the empty board: the canvas's ground, or the board's host. A card,
 * a thing, a label, a handle or a pill has another `data-canvas` or none.
 */
export function isGround(target: unknown): boolean {
  if (typeof target !== 'object' || target === null || !('dataset' in target)) return false;
  const { dataset } = target;
  if (typeof dataset !== 'object' || dataset === null) return false;
  if ('board' in dataset && typeof dataset.board === 'string') return true;
  if (!('canvas' in dataset) || typeof dataset.canvas !== 'string') return false;
  return GROUND.includes(dataset.canvas);
}

/** A press that has gone further than `MOVE_PX` on the screen drags; one let go before clicks. */
export const drags = (from: Point, to: Point): boolean =>
  Math.hypot(to.x - from.x, to.y - from.y) > MOVE_PX;

/** The scroll of a pan: where it was at the press, less the way the pointer went since. */
export function panScroll(start: Point, from: Point, to: Point): Point {
  return { x: start.x - (to.x - from.x), y: start.y - (to.y - from.y) };
}

/**
 * The click a drag on the canvas ends with is the drag's: no one else hears it (a capture
 * listener on the scroller runs first). A drag let go outside the window brings no click, so the
 * next press finds none waiting.
 */
export function swallowClick(scroll: EventTarget): void {
  const done = new AbortController();
  const options = { capture: true, signal: done.signal };
  scroll.addEventListener(
    'click',
    (event) => {
      event.stopImmediatePropagation();
      event.preventDefault();
      done.abort();
    },
    options,
  );
  scroll.addEventListener('pointerdown', () => done.abort(), options);
}

export type Pan = {
  /** A frame said Space went down or up while it had the keys. */
  frameSpace(down: boolean): void;
};

/** A press that pans, or may: where it began, the scroll then, the pointer now, the frame asked. */
type Drag = {
  pointer: number;
  from: Point;
  start: Point;
  to: Point;
  /** It pans: from the press (Space, the middle button) or once it went `MOVE_PX` (the ground). */
  panning: boolean;
  frame: number;
};

/** `ended`: a pan ended, so the canvas measures its area again. */
export function mountPan(scroll: HTMLElement, shield: HTMLElement | null, ended: () => void): Pan {
  const state: PanState = { page: false, frame: false, dragging: false };
  let drag: Drag | null = null;
  /** A drag with the right button just ended: its menu is still to come. */
  let menuDue = false;

  function render(): void {
    const view = panView(state);
    if (shield) shield.hidden = !view.shield;
    scroll.toggleAttribute('data-panning', view.cursor === 'grabbing');
  }

  function set(patch: Partial<PanState>): void {
    Object.assign(state, patch);
    render();
  }

  document.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (keepsSpace(target)) return;
    // Space would scroll whatever has focus.
    event.preventDefault();
    if (!state.page) set({ page: true });
  });
  document.addEventListener('keyup', (event) => {
    if (event.code === 'Space' && state.page) set({ page: false });
  });
  // The key may come up in another window or in a frame.
  window.addEventListener('blur', () => {
    if (state.page) set({ page: false });
  });

  /** `now`: it pans from the press; a press on the ground pans once it has gone `MOVE_PX`. */
  function press(event: PointerEvent, now: boolean): void {
    const at = { x: event.clientX, y: event.clientY };
    const start = { x: scroll.scrollLeft, y: scroll.scrollTop };
    drag = { pointer: event.pointerId, from: at, start, to: at, panning: now, frame: 0 };
    try {
      scroll.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is already gone: the drag ends with the next `pointerup`.
    }
    if (now) set({ dragging: true });
  }

  function write(now: Drag): void {
    now.frame = 0;
    const next = panScroll(now.start, now.from, now.to);
    scroll.scrollTo(next.x, next.y);
  }

  function stop(event: PointerEvent): void {
    const done = drag;
    if (!done || event.pointerId !== done.pointer) return;
    drag = null;
    menuDue = event.type === 'pointerup' && event.button === 2;
    // A press that never moved is a click: the ground hears it.
    if (!done.panning) return;
    if (done.frame !== 0) {
      cancelAnimationFrame(done.frame);
      write(done);
    }
    set({ dragging: false });
    swallowClick(scroll);
    ended();
  }

  if (shield) {
    shield.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 && event.button !== 2) return;
      event.preventDefault();
      press(event, true);
    });
    // The right button pans too, so its menu stays away while the shield is up.
    shield.addEventListener('contextmenu', (event) => event.preventDefault());
    // A press that moved focus out of the frame would end the frame's Space there.
    shield.addEventListener('mousedown', (event) => event.preventDefault());
  }
  // The middle button would start the browser's own auto-scroll.
  scroll.addEventListener('mousedown', (event) => {
    if (event.button === 1) event.preventDefault();
  });
  scroll.addEventListener('pointerdown', (event) => {
    // A press on the empty board takes the keys from a panel's control (a palette tile just
    // dragged): the arrows and the board's shortcuts reach the board. The pan's own press keeps
    // the browser from doing it.
    const focused = scroll.ownerDocument?.activeElement;
    if (focused && isGround(event.target) && focused instanceof HTMLElement) focused.blur();
    // The shield's press comes here too, already a pan.
    if (drag) return;
    if (event.button === 1) {
      event.preventDefault();
      press(event, true);
    } else if (event.button === 0 && !event.defaultPrevented && isGround(event.target)) {
      press(event, false);
    }
  });
  // The right button's menu comes with its release, when the drag is over; with Space let go
  // first the shield is down by then and the menu would open over the card.
  scroll.addEventListener('contextmenu', (event) => {
    if (menuDue) event.preventDefault();
    menuDue = false;
  });
  // Where the menu comes with the press instead, none follows the release: the next press starts clean.
  scroll.addEventListener(
    'pointerdown',
    () => {
      menuDue = false;
    },
    true,
  );
  scroll.addEventListener('pointermove', (event) => {
    const now = drag;
    if (!now || event.pointerId !== now.pointer) return;
    // The release was missed (it happened outside the window): the pan ends where it is.
    if (event.buttons === 0) {
      stop(event);
      return;
    }
    now.to = { x: event.clientX, y: event.clientY };
    if (!now.panning) {
      if (!drags(now.from, now.to)) return;
      now.panning = true;
      set({ dragging: true });
    }
    if (now.frame === 0) now.frame = requestAnimationFrame(() => write(now));
  });
  scroll.addEventListener('pointerup', stop);
  scroll.addEventListener('pointercancel', stop);
  scroll.addEventListener('lostpointercapture', stop);

  render();
  return {
    frameSpace(down) {
      if (state.frame !== down) set({ frame: down });
    },
  };
}
