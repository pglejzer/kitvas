// Overlay and swipe (plan 31, CC5): one figure lies over a box of the world, at an opacity, or cut
// by a line that is dragged across. Compare lays the compared card over the current one;
// "Compare with the element" lays a variant thing's figure over the element in the edit card.
//
// A frame is never moved in the DOM (it would reload): the figure only gets a transform, an
// opacity and a `clip-path`, and gets back what it had when the person leaves; a place the board
// wrote meanwhile stays. Nothing is written to the draft. When the world changes size (a width, a
// card), or the board places the figure (an undo, an arrow key), what is laid ends and the mode and
// amount shown are laid again, measured anew; for the element its box is asked again on a new size,
// and when the edit card shows a new render. No box ends it.

import type { ThingView } from '../board/thing-view.ts';
import { type Frame, frameMessage } from '../frames.ts';
import type { Canvas } from './canvas.ts';
import type { CardSource } from './card-list.ts';
import { FIRST_AMOUNT, mountOverlayControls, type OverlayMode } from './overlay-controls.ts';
import { widthCards } from './together.ts';
import type { Box } from './zoom.ts';

/** The figure, where it lies now (`from`) and the box it is laid over (`to`), in world pixels. */
type Lay = { world: HTMLElement; figure: HTMLElement; from: Box; to: Box };

const clamp = (share: number): number => Math.max(0, Math.min(1, share));

/** Where the swipe line stands: the share of `to`'s width under screen `x`, the world at `left`. */
export function shareAt(x: number, left: number, scale: number, to: Box): number {
  return clamp(((x - left) / scale - to.x) / to.width);
}

/** An element's box in the world's own pixels (the world is scaled by the zoom). */
function boxIn(world: HTMLElement, element: Element): Box {
  const origin = world.getBoundingClientRect();
  const scale = origin.width / world.offsetWidth;
  const rect = element.getBoundingClientRect();
  return {
    x: (rect.left - origin.left) / scale,
    y: (rect.top - origin.top) / scale,
    width: rect.width / scale,
    height: rect.height / scale,
  };
}

/** Scrolls the pane so the card's centre is in its middle, giving the sizer the room it needs; returns the way back. */
function centreCard(scroll: HTMLElement, sizer: HTMLElement, card: Element): () => void {
  const left = scroll.scrollLeft;
  const pane = scroll.getBoundingClientRect();
  const rect = card.getBoundingClientRect();
  const to = Math.max(0, left + rect.left + rect.width / 2 - pane.left - scroll.clientWidth / 2);
  sizer.style.minWidth = `${to + scroll.clientWidth}px`;
  scroll.scrollLeft = to;
  return () => {
    sizer.style.minWidth = '';
    scroll.scrollLeft = left;
  };
}

/** Calls `changed` when the world changes size: another width, another card. */
function onResize(world: HTMLElement, changed: () => void): void {
  if (typeof ResizeObserver === 'function') new ResizeObserver(changed).observe(world);
}

/** Lays the figure over `to`: `show` a mode, `end` puts the figure back as it was. */
function layOver(
  { world, figure, from, to }: Lay,
  moved: (share: number) => void,
): {
  show(mode: OverlayMode, amount: number): void;
  /** Whether the figure still has the transform written here: `false` once someone else placed it. */
  holds(): boolean;
  end(): void;
} {
  const own = {
    transform: figure.style.transform,
    opacity: figure.style.opacity,
    clip: figure.style.clipPath,
  };
  /** The transform written here, as the page reads it back; `null` while none is. */
  let wrote: string | null = null;
  const line = document.createElement('div');
  line.className = 'cmp-line';
  line.hidden = true;
  line.style.height = `${to.height}px`;
  world.append(line);
  let share = FIRST_AMOUNT;

  /** The figure shows right of the line, the line stands at `share` of the box. */
  function cut(): void {
    const at = share * to.width;
    figure.style.clipPath = `inset(0 0 0 ${at}px)`;
    line.style.transform = `translate(${to.x + at}px, ${to.y}px)`;
  }
  line.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    line.setPointerCapture(event.pointerId);
  });
  line.addEventListener('pointermove', (event) => {
    if (event.buttons === 0) return;
    const origin = world.getBoundingClientRect();
    share = shareAt(event.clientX, origin.left, origin.width / world.offsetWidth, to);
    cut();
    moved(share);
  });

  function put(): void {
    figure.toggleAttribute('data-over', false);
    // The board may have placed the figure meanwhile (another width): that place stays.
    if (figure.style.transform === wrote) figure.style.transform = own.transform;
    wrote = null;
    figure.style.opacity = own.opacity;
    figure.style.clipPath = own.clip;
    line.hidden = true;
  }
  return {
    show(mode, amount) {
      if (mode === 'side') return put();
      const move = `translate(${to.x - from.x}px, ${to.y - from.y}px)`;
      figure.toggleAttribute('data-over', true);
      figure.style.transform = `${own.transform} ${move}`.trim();
      wrote = figure.style.transform;
      figure.style.opacity = mode === 'swipe' ? own.opacity : String(amount);
      line.hidden = mode !== 'swipe';
      if (mode === 'swipe') {
        share = amount;
        cut();
      } else figure.style.clipPath = own.clip;
    },
    holds: () => figure.style.transform === wrote,
    end() {
      put();
      line.remove();
    },
  };
}

/** A figure the controls lay over a box. */
type Running = {
  /** What is laid ends, and the mode and amount shown are laid again, measured anew. */
  again(): void;
  /** Side by side, as its button; `true` when something was laid. */
  leave(): boolean;
};

/**
 * Works the controls in `host` over `figure`. `measure` is read whenever the figure is laid, at
 * rest. With `ended` (the element) the figure is laid at once as an overlay, and Esc or "Side by
 * side" puts it back, takes the controls away and calls it; else (compare) they leave the controls
 * up.
 */
function run(
  host: HTMLElement,
  world: HTMLElement,
  figure: HTMLElement,
  measure: () => { from: Box; to: Box },
  ended?: () => void,
  laying?: (on: boolean) => void,
): Running {
  const stop = new AbortController();
  let laid: ReturnType<typeof layOver> | undefined;
  let shown: { mode: OverlayMode; amount: number } = { mode: 'side', amount: FIRST_AMOUNT };
  const lay = (): ReturnType<typeof layOver> =>
    layOver({ world, figure, ...measure() }, (share) => {
      shown = { ...shown, amount: share };
      controls.setAmount(share);
    });
  function again(): void {
    if (!laid) return;
    laid.end();
    laid = lay();
    laid.show(shown.mode, shown.amount);
  }
  // The board may place the figure while it is laid over, and no world changes size then: the
  // figure's own style is watched, and a transform that is not the one written here lays it again.
  const placed =
    typeof MutationObserver === 'function'
      ? new MutationObserver(() => {
          if (laid && !laid.holds()) again();
        })
      : undefined;
  function apply(mode: OverlayMode, amount: number): void {
    shown = { mode, amount };
    if (mode !== 'side') {
      if (!laid) {
        laying?.(true);
        laid = lay();
        placed?.observe(figure, { attributes: true, attributeFilter: ['style'] });
        // A key pressed in a frame goes to that frame, not to the page that hears Esc: take the focus back.
        (document.activeElement as HTMLElement | null)?.blur?.();
      }
      laid.show(mode, amount);
      return;
    }
    if (laid) laying?.(false);
    laid?.end();
    laid = undefined;
    placed?.disconnect();
    if (!ended) return;
    controls.remove();
    stop.abort();
    ended();
  }
  const controls = mountOverlayControls(host, apply);
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || laid === undefined) return;
      controls.set('side');
      apply('side', FIRST_AMOUNT);
    },
    { signal: stop.signal },
  );
  if (ended) {
    controls.set('overlay');
    apply('overlay', FIRST_AMOUNT);
  }
  return {
    again,
    leave() {
      if (!laid) return false;
      apply('side', FIRST_AMOUNT);
      return true;
    },
  };
}

/**
 * A compare page: the compared card over the current one. While it is laid, the pane is scrolled
 * sideways so the current card's centre is in its middle, and the sizer gets the room that needs;
 * once it is not, the room goes and the scroll is what it was. Nothing without compare's controls.
 */
export function mountCompare(main: HTMLElement): void {
  const world = main.querySelector<HTMLElement>('[data-canvas="world"]');
  const scroll = main.querySelector<HTMLElement>('[data-canvas="scroll"]');
  const sizer = main.querySelector<HTMLElement>('[data-canvas="sizer"]');
  const host = main.querySelector<HTMLElement>('[data-overlay-controls]');
  const before = main.querySelector<HTMLElement>('[data-card="before"]');
  const older = before?.querySelector('.card-frame');
  const newer = main.querySelector('[data-card="current"] .card-frame');
  if (!world || !scroll || !sizer || !host || !before || !older || !newer) return;
  let back: (() => void) | undefined;
  const overlay = run(
    host,
    world,
    before,
    () => ({ from: boxIn(world, older), to: boxIn(world, newer) }),
    undefined,
    (on) => {
      if (on) back = centreCard(scroll, sizer, newer);
      else {
        back?.();
        back = undefined;
      }
    },
  );
  // Another width resizes both cards: the older one is laid on the newer one again.
  onResize(world, overlay.again);
}

/** What "Compare with the element" needs of the page: the world, the controls and the element's box. */
type Port = { world: HTMLElement; host: HTMLElement; locate(id: string): Promise<Box | null> };
let port: Port | null = null;
/** The comparison with an element that is up: its box asked again, or its end. */
let up: { relocate(): void; leave(): boolean } | null = null;

/**
 * Registers the page's part of "Compare with the element", once the canvas and the cards are
 * there. A page without the controls (no board, or Preview) leaves it with nothing to do.
 */
export function provideOverlay(main: HTMLElement, canvas: Canvas, cards: CardSource): void {
  const world = main.querySelector<HTMLElement>('[data-canvas="world"]');
  const host = main.querySelector<HTMLElement>('[data-overlay-controls]');
  // The element is in a width card: the edit card, or the first one while a thing's frame is (a
  // click on the variant made it the edit card).
  const card = (): Frame => widthCards(cards)[0] ?? cards.edit();
  port = world && host ? { world, host, locate: (id) => canvas.locate(card(), id) } : null;
  if (!world || !host) return;
  onResize(world, () => up?.relocate());
  // A new render in that card (a load, or a build it took in place) may move the element.
  window.addEventListener('message', (event) => {
    if (frameMessage([card()], event)?.message.type === 'ready') up?.relocate();
  });
}

/** Ends "Compare with the element" when it is up; `true` when it was. */
export function endOverlay(): boolean {
  return up?.leave() ?? false;
}

/**
 * Lays the thing's figure over the element's box in the edit card, as an overlay with the same
 * controls. Nothing is written; Esc and "Side by side" put the figure back where it was.
 */
export function compareWithElement(view: ThingView, elementId: string): void {
  const now = port;
  if (!now) return;
  void now.locate(elementId).then((first) => {
    if (!first) return;
    const { world, host } = now;
    endOverlay();
    let to = first;
    const running = run(
      host,
      world,
      view.figure,
      () => ({ from: boxIn(world, view.figure), to }),
      () => {
        if (up === comparison) up = null;
      },
    );
    // The element's box again: the figure is laid over it anew; an element gone ends it.
    const comparison = {
      relocate() {
        void now.locate(elementId).then((next) => {
          if (up !== comparison) return;
          if (next === null) running.leave();
          else {
            to = next;
            running.again();
          }
        });
      },
      leave: running.leave,
    };
    up = comparison;
  });
}
