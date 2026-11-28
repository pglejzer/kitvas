// Overlay and swipe (plan 31, CC5): one figure lies over a box of the world, at an opacity, or cut
// by a line that is dragged across. Compare lays the compared card over the current one;
// "Compare with the element" lays a variant thing's figure over the element in the edit card.
//
// A frame is never moved in the DOM (it would reload): the figure only gets a transform, an
// opacity and a `clip-path`, and gets back what it had when the person leaves. Nothing is written
// to the draft.

import type { ThingView } from '../board/thing-view.ts';
import type { Canvas } from './canvas.ts';
import type { CardSource } from './card-list.ts';
import { FIRST_AMOUNT, mountOverlayControls, type OverlayMode } from './overlay-controls.ts';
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

/** Lays the figure over `to`: `show` a mode, `end` puts the figure back as it was. */
function layOver(
  { world, figure, from, to }: Lay,
  moved: (share: number) => void,
): {
  show(mode: OverlayMode, amount: number): void;
  end(): void;
} {
  const own = {
    transform: figure.style.transform,
    opacity: figure.style.opacity,
    clip: figure.style.clipPath,
  };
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
    figure.style.transform = own.transform;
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
      figure.style.opacity = mode === 'swipe' ? own.opacity : String(amount);
      line.hidden = mode !== 'swipe';
      if (mode === 'swipe') {
        share = amount;
        cut();
      } else figure.style.clipPath = own.clip;
    },
    end() {
      put();
      line.remove();
    },
  };
}

/**
 * Works the controls in `host` over `figure`. `measure` is read when the figure is first laid, at
 * rest. With `once` (the element) the figure is laid at once as an overlay, and Esc or "Side by
 * side" puts it back and takes the controls away; else (compare) they leave the controls up.
 */
function run(
  host: HTMLElement,
  world: HTMLElement,
  figure: HTMLElement,
  measure: () => { from: Box; to: Box },
  once: boolean,
): () => void {
  const stop = new AbortController();
  let laid: ReturnType<typeof layOver> | undefined;
  function apply(mode: OverlayMode, amount: number): void {
    if (mode !== 'side') {
      if (!laid) {
        laid = layOver({ world, figure, ...measure() }, (share) => controls.setAmount(share));
        // A key pressed in a frame goes to that frame, not to the page that hears Esc: take the focus back.
        (document.activeElement as HTMLElement | null)?.blur?.();
      }
      laid.show(mode, amount);
      return;
    }
    laid?.end();
    laid = undefined;
    if (!once) return;
    controls.remove();
    stop.abort();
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
  if (once) {
    controls.set('overlay');
    apply('overlay', FIRST_AMOUNT);
  }
  return () => apply('side', FIRST_AMOUNT);
}

/** A compare page: the compared card over the current one. Nothing without compare's controls. */
export function mountCompare(main: HTMLElement): void {
  const world = main.querySelector<HTMLElement>('[data-canvas="world"]');
  const host = main.querySelector<HTMLElement>('[data-overlay-controls]');
  const before = main.querySelector<HTMLElement>('[data-card="before"]');
  const older = before?.querySelector('.card-frame');
  const newer = main.querySelector('[data-card="current"] .card-frame');
  if (!world || !host || !before || !older || !newer) return;
  run(host, world, before, () => ({ from: boxIn(world, older), to: boxIn(world, newer) }), false);
}

/** What "Compare with the element" needs of the page: the world, the controls and the element's box. */
type Port = { world: HTMLElement; host: HTMLElement; locate(id: string): Promise<Box | null> };
let port: Port | null = null;
/** Puts back the comparison that is up, so a second one starts from a figure at rest. */
let leave: (() => void) | null = null;

/**
 * Registers the page's part of "Compare with the element", once the canvas and the cards are
 * there. A page without the controls (no board, or Preview) leaves it with nothing to do.
 */
export function provideOverlay(main: HTMLElement, canvas: Canvas, cards: CardSource): void {
  const world = main.querySelector<HTMLElement>('[data-canvas="world"]');
  const host = main.querySelector<HTMLElement>('[data-overlay-controls]');
  port = world && host ? { world, host, locate: (id) => canvas.locate(cards.edit(), id) } : null;
}

/**
 * Lays the thing's figure over the element's box in the edit card, as an overlay with the same
 * controls. Nothing is written; Esc and "Side by side" put the figure back where it was.
 */
export function compareWithElement(view: ThingView, elementId: string): void {
  const now = port;
  if (!now) return;
  void now.locate(elementId).then((to) => {
    if (!to) return;
    const { world, host } = now;
    leave?.();
    leave = run(host, world, view.figure, () => ({ from: boxIn(world, view.figure), to }), true);
  });
}
