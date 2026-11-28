// The selection rectangle on the board (plan 31, goal 3): in Edit, Shift and a drag that starts on
// the empty board draws a rectangle on the screen; at the release every thing whose figure it
// touches joins the selection (Figma's rule: touching is enough). Only things: an element of the
// page is never picked here. The press is the rectangle's: the pan leaves a press whose default is
// prevented (`canvas/pan.ts`), and the click the drag ends with is swallowed, so the ground never
// clears what was just picked. A Shift press that does not move stays a click for the ground. The
// rectangle is drawn once a frame; the figures are read once, at the release.

import { rectOf, touches } from '../../frame/page/rect.ts';
import { drags, isGround, swallowClick } from '../canvas/pan.ts';
import type { Point } from '../canvas/zoom.ts';

/** A box on the screen, as `getBoundingClientRect` gives it. */
type ScreenBox = { left: number; top: number; width: number; height: number };

export type MarqueeDeps = {
  scroll: HTMLElement;
  /**
   * Where the rectangle is drawn: a layer at the world's corner (its `--canvas-zoom` scales the
   * rectangle back to the screen), or one outside the world.
   */
  layer: HTMLElement;
  figures(): readonly { name: string; element: HTMLElement }[];
  /** Adds the things named to the selection. */
  pick(names: readonly string[]): void;
};

/** The things whose figures `rect` touches, all on the screen, in the order given. */
export function touchedBy(
  rect: ScreenBox,
  figures: readonly { name: string; box: ScreenBox }[],
): string[] {
  return figures.filter((figure) => touches(rect, figure.box)).map((figure) => figure.name);
}

type Press = {
  pointer: number;
  from: Point;
  to: Point;
  /** The layer's corner on the screen and its scale, read at the press. */
  corner: Point;
  scale: number;
  /** The rectangle, once the press has gone `MOVE_PX`. */
  drawn: HTMLElement | null;
  frame: number;
};

/** Returns the way to stop: a rectangle being drawn goes, nothing picked. */
export function mountMarquee(deps: MarqueeDeps): () => void {
  const { scroll, layer } = deps;
  const stop = new AbortController();
  const on = { signal: stop.signal };
  let press: Press | null = null;

  const editing = (): boolean =>
    scroll.closest<HTMLElement>('[data-mode]')?.dataset.mode === 'edit';

  /** The rectangle in the layer's own pixels. */
  function draw(now: Press): void {
    now.frame = 0;
    if (!now.drawn) return;
    const box = rectOf(now.from, now.to);
    const x = (box.left - now.corner.x) / now.scale;
    const y = (box.top - now.corner.y) / now.scale;
    const { style } = now.drawn;
    style.transform = `translate(${x}px, ${y}px)`;
    style.width = `${box.width / now.scale}px`;
    style.height = `${box.height / now.scale}px`;
  }

  /** Ends the press once; `pick`: at the release, the things it touches join the selection. */
  function end(pick: boolean): void {
    const done = press;
    if (!done) return;
    press = null;
    if (done.frame !== 0) cancelAnimationFrame(done.frame);
    if (!done.drawn) return;
    done.drawn.remove();
    scroll.removeAttribute('data-marquee');
    swallowClick(scroll);
    if (!pick) return;
    const rect = rectOf(done.from, done.to);
    const figures = deps.figures().map(({ name, element }) => ({
      name,
      box: element.getBoundingClientRect(),
    }));
    const names = touchedBy(rect, figures);
    if (names.length > 0) deps.pick(names);
  }

  // Before the pan hears the press (a capture listener runs first), so it can leave it.
  scroll.addEventListener(
    'pointerdown',
    (event) => {
      if (press || event.button !== 0 || !event.shiftKey) return;
      if (!isGround(event.target) || !editing()) return;
      event.preventDefault();
      const corner = layer.getBoundingClientRect();
      const zoom = Number(getComputedStyle(layer).getPropertyValue('--canvas-zoom'));
      const at = { x: event.clientX, y: event.clientY };
      press = {
        pointer: event.pointerId,
        from: at,
        to: at,
        corner: { x: corner.left, y: corner.top },
        scale: zoom > 0 ? zoom : 1,
        drawn: null,
        frame: 0,
      };
      try {
        scroll.setPointerCapture(event.pointerId);
      } catch {
        // A pointer that is already gone: the press ends with the next `pointerup`.
      }
    },
    { capture: true, signal: stop.signal },
  );
  scroll.addEventListener(
    'pointermove',
    (event) => {
      const now = press;
      if (!now || event.pointerId !== now.pointer) return;
      // The release was missed (it happened outside the window): it ends where it is.
      if (event.buttons === 0) {
        end(true);
        return;
      }
      now.to = { x: event.clientX, y: event.clientY };
      if (!now.drawn) {
        if (!drags(now.from, now.to)) return;
        now.drawn = document.createElement('div');
        now.drawn.className = 'board-marquee';
        layer.append(now.drawn);
        scroll.setAttribute('data-marquee', '');
      }
      if (now.frame === 0) now.frame = requestAnimationFrame(() => draw(now));
    },
    on,
  );
  scroll.addEventListener(
    'pointerup',
    (event) => {
      if (event.pointerId === press?.pointer) end(true);
    },
    on,
  );
  scroll.addEventListener(
    'pointercancel',
    (event) => {
      if (event.pointerId === press?.pointer) end(false);
    },
    on,
  );
  scroll.addEventListener(
    'lostpointercapture',
    (event) => {
      if (event.pointerId === press?.pointer) end(true);
    },
    on,
  );
  return () => {
    end(false);
    stop.abort();
  };
}
