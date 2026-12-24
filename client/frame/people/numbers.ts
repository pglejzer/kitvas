// The numbers of the open comments on a shared draft's elements, each in its author's colour, hung
// at the element's top right corner. One overlay at the end of `body`, in a closed shadow root,
// hidden from assistive technology: the comments list says the same in words. It takes the pointer:
// a hover, a press and a right click on the numbers go to the page, and to nothing of the draft or
// the editor (`../page/overlay/own-pointer.ts`).

import { NUMBER_RULES } from '../../../src/studio/pages/brand/number.ts';
import type { CommentMark, PeopleFrameBody } from '../../channel/people-protocol.ts';
import { elementsWith } from '../edit/tree.ts';
import { pinAt } from '../lens/place.ts';
import { boxOf } from '../page/canvas.ts';
import { createFollow } from '../page/follow/follow.ts';
import { overlayHostStyle, setPlace } from '../page/overlay/host.ts';
import { ownPointer } from '../page/overlay/own-pointer.ts';
import { clearTop, type Point, type Rect } from '../page/place.ts';
import { pageRect } from '../page/rect.ts';
import { inColour } from './overlay.ts';
import type { Size } from './place.ts';

/** The overlay's host element: what the frame's other listeners see as the target of a press. */
export const NUMBERS_HOST = 'kitvas-comment-numbers';

const HEIGHT = 22;
/** How far the numbers' bottom left corner lies inside the element's top right one. */
const INSET = 3;
/** Between two groups that share a corner. */
const GAP = 2;
/** Past this many, the last one stands for the rest. */
const MOST = 4;

const SHEET = `
.group {
  position: absolute; left: 0; top: 0; display: flex; width: max-content; transform-origin: 0 0;
  pointer-events: auto; cursor: pointer; user-select: none; -webkit-user-select: none;
}
${NUMBER_RULES}
.group > .comment-number { box-shadow: 0 0 0 1.5px white, 0 2px 6px rgb(16 18 22 / 0.28); }
.group > .comment-number + .comment-number { margin-left: -4px; border-radius: 11px; }
.group > .comment-number:hover { position: relative; z-index: 1; scale: 1.12; }
.off { display: none; }
@media (forced-colors: active) {
  .group > .comment-number { border: 1px solid CanvasText; }
}
`;

export type Numbers = {
  /** Draws these numbers in place of the ones drawn before. An empty list removes the overlay. */
  draw(marks: readonly CommentMark[]): void;
  /** Puts everything where the page is now. */
  update(): void;
  follow(until: Promise<unknown>): void;
  /** The inverse of the canvas zoom: the numbers keep their size on the screen. */
  scale(value: number): void;
};

/**
 * The bottom left corner of the numbers lies just inside the element's top right corner; moved to
 * stay inside the page, then below any of `taken`: two elements often share one corner.
 */
export function placeNumbers(element: Rect, size: Size, page: Size, taken: readonly Rect[]): Point {
  const right = element.left + element.width - INSET;
  const left = Math.max(0, Math.min(right, page.width - size.width));
  const above = element.top + INSET - size.height;
  const top = Math.max(0, Math.min(above, page.height - size.height));
  return { left, top: clearTop({ left, top, ...size }, taken, GAP) };
}

type Drawn = { mark: CommentMark; node: HTMLElement; element?: Element | undefined };
type Layer = { host: HTMLElement; box: HTMLElement };

function createLayer(): Layer {
  const host = document.createElement(NUMBERS_HOST);
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = overlayHostStyle(2147483646);
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = document.createElement('style');
  sheet.textContent = SHEET;
  const box = document.createElement('div');
  shadow.append(sheet, box);
  return { host, box };
}

export function createNumbers(tell: (body: PeopleFrameBody) => void): Numbers {
  let layer: Layer | undefined;
  let scale = 1;
  let drawn: Drawn[] = [];
  const page = createFollow(update);

  function marked(one: Drawn, press: boolean): void {
    const box = boxOf(one.node.getBoundingClientRect());
    if (box) tell({ type: 'marked', element: one.mark.element, box, press });
  }

  ownPointer(
    () => layer?.host,
    (event) => {
      const menu = event.type === 'contextmenu';
      // A double click's second click says nothing more.
      if (!menu && (event.type !== 'click' || event.button !== 0 || event.detail > 1)) return;
      const boxes = drawn.map(({ node }) => node.getBoundingClientRect());
      const hit = drawn[pinAt(boxes, event.clientX, event.clientY)];
      if (!hit) return;
      if (!menu) return marked(hit, true);
      const at = { x: Math.round(event.clientX), y: Math.round(event.clientY) };
      tell({ type: 'asked', element: hit.mark.element, at });
    },
  );

  function groupOf(mark: CommentMark): Drawn {
    const node = document.createElement('div');
    node.className = 'group';
    const { numbers } = mark;
    const shown = numbers.length > MOST ? numbers.slice(0, MOST - 1) : numbers;
    const said = shown.map(({ n, tone }) => ({ words: String(n), tone }));
    // The rest, in the colour of the first of them.
    const rest = numbers[shown.length];
    if (rest) said.push({ words: `+${numbers.length - shown.length}`, tone: rest.tone });
    for (const { words, tone } of said) {
      const number = inColour('comment-number', tone);
      number.textContent = words;
      node.append(number);
    }
    const one: Drawn = { mark, node };
    // A finger's tap is a click and no hover.
    node.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') marked(one, false);
    });
    node.addEventListener('pointerleave', (event) => {
      if (event.pointerType !== 'touch') tell({ type: 'unmarked' });
    });
    return one;
  }

  function update(): void {
    if (!layer || drawn.length === 0) return;
    const origin = pageRect(layer.host);
    const root = document.documentElement;
    const size = {
      width: root.clientWidth,
      height: Math.max(root.scrollHeight, document.body.scrollHeight),
    };
    // Every copy, in document order, read once; found again each time, as a render has other ones.
    const copies = new Map<string, Element[]>();
    for (const element of elementsWith(new Set(drawn.map(({ mark }) => mark.element.id)))) {
      const id = element.getAttribute('data-ks') ?? '';
      const had = copies.get(id);
      if (had) had.push(element);
      else copies.set(id, [element]);
    }
    const taken: Rect[] = [];
    for (const one of drawn) {
      const { id, item = 0 } = one.mark.element;
      const element = copies.get(id)?.[item];
      if (element && element !== one.element) page.observe(element);
      one.element = element;
      const rect = element && pageRect(element);
      const shown = rect !== undefined && (rect.width > 0 || rect.height > 0);
      one.node.classList.toggle('off', !shown);
      if (!shown) continue;
      const own = { width: one.node.offsetWidth * scale, height: HEIGHT * scale };
      const at = placeNumbers(rect, own, size, taken);
      taken.push({ ...at, ...own });
      one.node.style.scale = String(scale);
      setPlace(one.node, at.left - origin.left, at.top - origin.top);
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
      layer ??= createLayer();
      document.body.append(layer.host);
      drawn = marks.map(groupOf);
      layer.box.append(...drawn.map(({ node }) => node));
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
