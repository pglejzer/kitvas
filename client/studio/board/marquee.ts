// The selection rectangle on the board (plan 31, goal 3): in Edit, Shift and a drag that starts on
// the empty board draws a rectangle on the screen; every thing whose box it touches is marked
// `data-touched` while it is pulled, and joins the selection at the release (Figma's rule:
// touching is enough). Only things: an element of the page is never picked here. The press is the
// rectangle's: the pan leaves a press whose default is prevented (`canvas/pan.ts`), and the click
// the drag ends with is swallowed, so the ground never clears what was just picked. A Shift press
// that does not move stays a click for the ground. The rectangle is drawn once a frame and tested
// against the things' boxes, taken at the press, by arithmetic in the layer's pixels; the release
// picks by the same arithmetic, so what it takes is what was marked. No layout is read after the
// press.

import { rectOf, touches } from '../../frame/page/rect.ts';
import { drags, isGround, swallowClick } from '../canvas/pan.ts';
import type { Box, Point } from '../canvas/zoom.ts';

/** A box as `getBoundingClientRect` gives it: on the screen, or in the layer's pixels. */
type ScreenBox = { left: number; top: number; width: number; height: number };

export type MarqueeDeps = {
  scroll: HTMLElement;
  /**
   * Where the rectangle is drawn: the layer at the world's corner, so its pixels are the world's
   * (its `--canvas-zoom` scales the rectangle back to the screen).
   */
  layer: HTMLElement;
  /** Every thing's box in world pixels (`BoardView.boxes()`), taken at the press. */
  boxes(): ReadonlyMap<string, Box>;
  /** The things' figures, marked `data-touched` while the rectangle touches them. */
  figures(): readonly { name: string; element: HTMLElement }[];
  /** Adds the things named to the selection. */
  pick(names: readonly string[]): void;
};

/** The things whose boxes `rect` touches, both in the same pixels, in the order given. */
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
  /** The things' boxes in the layer's pixels, taken at the press. */
  boxes: { name: string; box: ScreenBox }[];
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

  /** In Edit, and the editor is not held (`edit/ai/talk/hold.ts`). */
  const editing = (): boolean => {
    const screen = scroll.closest<HTMLElement>('[data-mode]')?.dataset;
    return screen?.mode === 'edit' && screen.held === undefined;
  };

  /** The rectangle in the layer's own pixels. */
  function inLayer(now: Press): ScreenBox {
    const box = rectOf(now.from, now.to);
    return {
      left: (box.left - now.corner.x) / now.scale,
      top: (box.top - now.corner.y) / now.scale,
      width: box.width / now.scale,
      height: box.height / now.scale,
    };
  }

  /** The figures of `names` are marked touched, and no other. */
  function mark(names: readonly string[]): void {
    for (const { name, element } of deps.figures()) {
      element.toggleAttribute('data-touched', names.includes(name));
    }
  }

  function draw(now: Press): void {
    now.frame = 0;
    if (!now.drawn) return;
    const box = inLayer(now);
    const { style } = now.drawn;
    style.transform = `translate(${box.left}px, ${box.top}px)`;
    style.width = `${box.width}px`;
    style.height = `${box.height}px`;
    mark(touchedBy(box, now.boxes));
  }

  /** Ends the press once; `pick`: at the release, the things it touches join the selection. */
  function end(pick: boolean): void {
    const done = press;
    if (!done) return;
    press = null;
    if (done.frame !== 0) cancelAnimationFrame(done.frame);
    if (!done.drawn) return;
    done.drawn.remove();
    mark([]);
    scroll.removeAttribute('data-marquee');
    swallowClick(scroll);
    if (!pick) return;
    const names = touchedBy(inLayer(done), done.boxes);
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
        boxes: [...deps.boxes()].map(([name, box]) => ({
          name,
          box: { left: box.x, top: box.y, width: box.width, height: box.height },
        })),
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
