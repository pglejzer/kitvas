// The minimap (plan 31, goal 9): in Edit, where the page has a board, at the bottom right of the
// canvas above the zoom pill, never over a panel or the bottom row. It shows the whole scrolled
// area at most 200 by 140 px: the cards filled, the things outlined, the view as a frame. A press
// outside the frame centres the view there and is a jump (Back returns to where it was); a press on
// the frame carries it, and either drag moves the view, one scroll a frame, with the area held as
// it was at the press. It is drawn again when the canvas was drawn (while it sleeps, once it
// wakes), and its frame moves on scroll, both in `requestAnimationFrame`. It shows while the view
// moves (a pan, a scroll, a zoom, its own drag) and goes `MAP_AWAKE_MS` after the last move,
// unless the pointer is on it, as a scroll bar does. The rules (`mapOf`, `onMap`, `fromMap`) are
// pure.

import { text } from '../edit/texts.ts';
import type { Box, Point } from './zoom.ts';

export const MAP_SIZE = { width: 200, height: 140 } as const;
/** How long the map stays after the view's last move. */
export const MAP_AWAKE_MS = 1_500;

/** How the area fits the map: its scale and the map's size in pixels. */
export type MapFit = { scale: number; width: number; height: number };

/** The scale that fits `area` (world pixels) into `MAP_SIZE`; none for an area of no size. */
export function mapOf(area: Box): MapFit {
  if (!(area.width > 0) || !(area.height > 0)) return { scale: 0, width: 0, height: 0 };
  const scale = Math.min(MAP_SIZE.width / area.width, MAP_SIZE.height / area.height);
  return { scale, width: Math.round(area.width * scale), height: Math.round(area.height * scale) };
}

/** A world box on the map. */
export function onMap(box: Box, area: Box, scale: number): Box {
  return {
    x: (box.x - area.x) * scale,
    y: (box.y - area.y) * scale,
    width: box.width * scale,
    height: box.height * scale,
  };
}

/** The world point under a point of the map. */
export const fromMap = (point: Point, area: Box, scale: number): Point => ({
  x: area.x + point.x / scale,
  y: area.y + point.y / scale,
});

const inside = (point: Point, box: Box): boolean =>
  point.x >= box.x &&
  point.y >= box.y &&
  point.x <= box.x + box.width &&
  point.y <= box.y + box.height;

export type MinimapDeps = {
  /** The canvas the map lies on, its scroller and its world. */
  region: HTMLElement;
  scroll: HTMLElement;
  world: HTMLElement;
  /** In Edit, where the page has a board. */
  shown(): boolean;
  /** The scrolled area, the things and the view shown, in world pixels. */
  area(): Box;
  things(): readonly Box[];
  view(): Box;
  /** A press outside the frame is a jump: told before the view moves. */
  jump(): void;
  /** Scrolls so that world point `at` is in the middle of the view, at the zoom it has. */
  centre(at: Point): void;
  /** A drag on the map ended: the area is measured again. */
  ended(): void;
};

export type Minimap = {
  /** The canvas was drawn: the map follows, once a frame. */
  draw(): void;
};

/** The cards in the world's own pixels: the world's figures, the board's host aside. */
function cardBoxes(world: HTMLElement): Box[] {
  return [...world.querySelectorAll<HTMLElement>(':scope > .card-box')].map((card) => ({
    x: card.offsetLeft,
    y: card.offsetTop,
    width: card.offsetWidth,
    height: card.offsetHeight,
  }));
}

function part(className: string): HTMLElement {
  const node = document.createElement('div');
  node.className = className;
  return node;
}

function place(node: HTMLElement, box: Box): void {
  node.style.transform = `translate(${box.x}px, ${box.y}px)`;
  node.style.width = `${box.width}px`;
  node.style.height = `${box.height}px`;
}

type Drag = { pointer: number; corner: Point; area: Box; scale: number; offset: Point; to: Point };

export function mountMinimap(deps: MinimapDeps): Minimap {
  const map = part('k-pop minimap');
  map.setAttribute('role', 'img');
  map.setAttribute('aria-label', text('canvas.minimap'));
  map.title = text('canvas.minimap');
  map.hidden = true;
  const marks = part('minimap-marks');
  const frame = part('minimap-view');
  map.append(marks, frame);
  deps.region.append(map);

  let fit: { area: Box; scale: number } = { area: { x: 0, y: 0, width: 0, height: 0 }, scale: 0 };
  let pending = 0;
  let whole = false;
  let drag: Drag | null = null;
  let moving = 0;
  /** The view moved in the last `MAP_AWAKE_MS`, or the pointer is on the map. */
  let awake = false;
  let over = false;
  let sleep: ReturnType<typeof setTimeout> | undefined;

  function wake(): void {
    awake = true;
    clearTimeout(sleep);
    sleep = setTimeout(() => {
      awake = false;
      schedule(false);
    }, MAP_AWAKE_MS);
  }

  function drawWhole(): void {
    const area = deps.area();
    const { scale, width, height } = mapOf(area);
    fit = { area, scale };
    map.style.width = `${width}px`;
    map.style.height = `${height}px`;
    const cards = cardBoxes(deps.world);
    const things = deps.things();
    const drawn = (className: string) => (box: Box) => {
      const node = part(`minimap-mark ${className}`);
      place(node, onMap(box, area, scale));
      return node;
    };
    const filled = cards.map(drawn('minimap-card'));
    marks.replaceChildren(...filled, ...things.map(drawn('minimap-thing')));
  }

  /** Why the map hides, its scale aside: not in Edit with a board, or the view rests unwatched. */
  const asleep = (): boolean => !deps.shown() || !(awake || over);

  function drawView(): void {
    const view = deps.view();
    // Kept through a drag on it.
    map.hidden = drag === null && (fit.scale === 0 || asleep());
    if (!map.hidden) place(frame, onMap(view, fit.area, fit.scale));
  }

  function schedule(all: boolean): void {
    whole ||= all;
    if (pending !== 0) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      // A map that sleeps reads no card and makes no mark: it is drawn whole when it wakes. The
      // first draw, which finds the scale, runs.
      if (whole && (fit.scale === 0 || drag !== null || !asleep())) {
        drawWhole();
        whole = false;
      }
      drawView();
    });
  }

  deps.scroll.addEventListener(
    'scroll',
    () => {
      wake();
      schedule(false);
    },
    { passive: true },
  );
  map.addEventListener('pointerenter', () => {
    over = true;
  });
  map.addEventListener('pointerleave', () => {
    over = false;
    wake();
  });

  /** The world point under the pointer, by the map as it was at the press. */
  function pointAt(now: Drag, event: PointerEvent): Point {
    const point = { x: event.clientX - now.corner.x, y: event.clientY - now.corner.y };
    return fromMap(point, now.area, now.scale);
  }

  function move(now: Drag): void {
    moving = 0;
    deps.centre({ x: now.to.x + now.offset.x, y: now.to.y + now.offset.y });
  }

  function end(event: PointerEvent): void {
    const done = drag;
    if (!done || event.pointerId !== done.pointer) return;
    drag = null;
    if (moving !== 0) {
      cancelAnimationFrame(moving);
      move(done);
    }
    deps.scroll.removeAttribute('data-panning');
    // The canvas draws again, and so does the map.
    deps.ended();
  }

  map.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag || fit.scale === 0) return;
    event.preventDefault();
    const rect = map.getBoundingClientRect();
    const now: Drag = {
      pointer: event.pointerId,
      corner: { x: rect.left, y: rect.top },
      area: fit.area,
      scale: fit.scale,
      offset: { x: 0, y: 0 },
      to: { x: 0, y: 0 },
    };
    const at = pointAt(now, event);
    now.to = at;
    const view = deps.view();
    if (inside(at, view)) {
      // The frame is carried from where it was taken.
      now.offset = { x: view.x + view.width / 2 - at.x, y: view.y + view.height / 2 - at.y };
    } else {
      deps.jump();
      deps.centre(at);
    }
    drag = now;
    // The canvas's own pan: the area is not measured until the drag ends.
    deps.scroll.toggleAttribute('data-panning', true);
    try {
      map.setPointerCapture(event.pointerId);
    } catch {
      // A pointer that is already gone: the drag ends with the next `pointerup`.
    }
  });
  map.addEventListener('pointermove', (event) => {
    const now = drag;
    if (!now || event.pointerId !== now.pointer) return;
    if (event.buttons === 0) {
      end(event);
      return;
    }
    now.to = pointAt(now, event);
    if (moving === 0) moving = requestAnimationFrame(() => move(now));
  });
  map.addEventListener('pointerup', end);
  map.addEventListener('pointercancel', end);
  map.addEventListener('lostpointercapture', end);

  return {
    draw() {
      schedule(true);
    },
  };
}
