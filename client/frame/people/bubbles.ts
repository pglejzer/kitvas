// The number of open comments on an element of a shared draft, as a speech bubble hung from its
// bottom right corner, clear of a selection's outline (note pins sit bottom left, live tags top
// left, the check's dots top right). One overlay at the end of `body`, in a closed shadow root, never
// taking the pointer, and hidden from assistive technology: the comments panel says the same in words.

import type { CommentMark } from '../../channel/people-protocol.ts';
import { createFollow } from '../page/follow/follow.ts';
import { firstById, overlayHostStyle, setPlace } from '../page/overlay-host.ts';
import type { Point, Rect } from '../page/place.ts';
import { pageRect } from '../page/rect.ts';
import { toned } from '../tones/tones.ts';
import type { Size } from './place.ts';

const HEIGHT = 18;

const SHEET = `
.bubble {
  position: absolute; left: 0; top: 0; box-sizing: border-box; pointer-events: none;
  min-width: ${HEIGHT}px; height: ${HEIGHT}px; padding: 0 5px; transform-origin: 0 0;
  border-radius: 2px ${HEIGHT / 2}px ${HEIGHT / 2}px ${HEIGHT / 2}px;
  display: flex; align-items: center; justify-content: center; white-space: nowrap;
  font: 700 10px/1 system-ui, -apple-system, "Segoe UI", sans-serif; letter-spacing: 0;
  font-variant-numeric: tabular-nums;
  background: var(--kv-bubble, CanvasText); color: var(--kv-on-select, Canvas);
  border: 1px solid var(--kv-on-select, Canvas);
}
.off { display: none; }
`;

export type Bubbles = {
  /** Draws these counts in place of the ones drawn before. An empty list removes the overlay. */
  draw(marks: readonly CommentMark[]): void;
  /** Puts everything where the page is now. */
  update(): void;
  follow(until: Promise<unknown>): void;
  /** The inverse of the canvas zoom: a bubble keeps its size on the screen. */
  scale(value: number): void;
};

/**
 * Its pointed top left corner on the element's bottom right corner, so no outline of the element
 * crosses the number; moved to stay inside the page.
 */
export function placeBubble(element: Rect, bubble: Size, page: Size): Point {
  const left = element.left + element.width;
  const top = element.top + element.height;
  return {
    left: Math.max(0, Math.min(left, page.width - bubble.width)),
    top: Math.max(0, Math.min(top, page.height - bubble.height)),
  };
}

type Drawn = { id: string; node: HTMLElement; element?: Element | undefined };

export function createBubbles(): Bubbles {
  let layer: { host: HTMLElement; box: HTMLElement } | undefined;
  let scale = 1;
  let drawn: Drawn[] = [];
  const page = createFollow(update);

  function createLayer(): { host: HTMLElement; box: HTMLElement } {
    const host = document.createElement('kitvas-comment-counts');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = overlayHostStyle(2147483646);
    toned(host);
    const shadow = host.attachShadow({ mode: 'closed' });
    const sheet = document.createElement('style');
    sheet.textContent = SHEET;
    const box = document.createElement('div');
    shadow.append(sheet, box);
    return { host, box };
  }

  function update(): void {
    if (!layer || drawn.length === 0) return;
    const origin = pageRect(layer.host);
    const root = document.documentElement;
    const size = {
      width: root.clientWidth,
      height: Math.max(root.scrollHeight, document.body.scrollHeight),
    };
    const elements = firstById();
    for (const bubble of drawn) {
      // Found again each time: a new render has other elements.
      const element = elements.get(bubble.id);
      if (element && element !== bubble.element) page.observe(element);
      bubble.element = element;
      const rect = element && pageRect(element);
      const shown = rect !== undefined && (rect.width > 0 || rect.height > 0);
      bubble.node.classList.toggle('off', !shown);
      if (!shown) continue;
      const own = { width: bubble.node.offsetWidth * scale, height: HEIGHT * scale };
      const at = placeBubble(rect, own, size);
      bubble.node.style.scale = String(scale);
      setPlace(bubble.node, at.left - origin.left, at.top - origin.top);
    }
  }

  return {
    draw(marks) {
      for (const { node } of drawn) node.remove();
      drawn = [];
      if (marks.length === 0) {
        layer?.host.remove();
        page.stop();
        return;
      }
      // One host for the life of the frame: `toned` keeps what it is given.
      layer ??= createLayer();
      document.body.append(layer.host);
      for (const { id, count } of marks) {
        const node = document.createElement('div');
        node.className = 'bubble';
        node.textContent = String(count);
        layer.box.append(node);
        drawn.push({ id, node });
      }
      page.watch();
      update();
    },
    update,
    follow: page.until,
    scale(value) {
      scale = value;
      update();
    },
  };
}
