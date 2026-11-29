// The spare frame of a carry (plan 31, CB3): one more frame of the version's build, sandboxed as a
// card's is, loaded again after each build and hidden until a drag passes a card's edge. Then it
// is made the card's window wide, told `only` the carried elements, and its picture is cut down to
// the box it tells, so the board shows them from the build the page already has at once. It is no
// card: no other part of the page hears it, and only the numbers it tells size the cut.
//
// A new width reaches the frame's own window with the page's next layout, and a sandboxed frame
// may run in a process of its own, which hears of it a little later still. So after a width change
// the frame is asked one frame after that layout, never before: it measures at the card's width.

import { frameWidth } from '../../canvas/card-list.ts';
import { cardAddress } from '../../canvas/card-rules.ts';
import { frameHeight } from '../../canvas/width.ts';
import type { Size } from '../../canvas/zoom.ts';
import { type Frame, frameMessage, sendEdit } from '../../frames.ts';
import { newChannel } from '../thing-view.ts';

export type Spare = {
  /** What the board moves: the frame cut down to the element, laid in the canvas's world. */
  picture: HTMLElement;
  /** Loads the build the lead frame shows; again after each build. */
  load(): void;
  /**
   * Shows the elements `ids` of a card `width` wide: their size, `null` when the frame cannot.
   * `item`, with one id: that copy of it (one copy of a list, FX4).
   */
  show(width: number, ids: readonly string[], item?: number): Promise<Size | null>;
  hide(): void;
};

export function createSpare(main: HTMLElement, lead: Frame): Spare {
  const picture = document.createElement('div');
  picture.className = 'board-spare';
  picture.hidden = true;
  const element = document.createElement('iframe');
  // The sandbox is on before the frame is in the page, so it never loads without it.
  element.setAttribute('sandbox', 'allow-scripts');
  element.setAttribute('referrerpolicy', 'no-referrer');
  element.setAttribute('aria-hidden', 'true');
  element.tabIndex = -1;
  picture.append(element);
  main.querySelector('[data-canvas="world"]')?.append(picture);
  const frame: Frame = { role: 'current', channel: newChannel(), element, ready: false };
  let request = 0;
  let waiting: ((size: Size | null) => void) | null = null;

  const answer = (size: Size | null): void => {
    const done = waiting;
    waiting = null;
    done?.(size);
  };

  /**
   * The window of a card `width` wide, so the kit's media queries answer as they do there; `true`
   * when the width changed.
   */
  function widen(width: number): boolean {
    if (width <= 0 || element.width === String(width)) return false;
    element.width = String(width);
    element.style.width = `${width}px`;
    element.style.height = `${frameHeight(width)}px`;
    return true;
  }

  window.addEventListener('message', (event) => {
    const heard = frameMessage([frame], event);
    if (!heard) return;
    const { message } = heard;
    if (message.type === 'ready') frame.ready = true;
    // The page's ground behind the picture, as every card's frame has it: no white at its edge.
    if (message.type === 'ready' || message.type === 'shown') {
      element.style.backgroundColor = message.ground ?? '';
    }
    // An answer nothing waits for any more (the carry ended) shows nothing.
    if (message.type !== 'only-box' || message.request !== request || !waiting) return;
    const { box } = message;
    if (box) {
      picture.style.width = `${box.width}px`;
      picture.style.height = `${box.height}px`;
      element.style.left = `${-box.x}px`;
      element.style.top = `${-box.y}px`;
      picture.hidden = false;
    }
    answer(box && { width: box.width, height: box.height });
  });

  return {
    picture,
    load() {
      const src = cardAddress(lead.element.src, frame.channel, main.dataset.state);
      if (src === undefined) return;
      widen(frameWidth(lead));
      frame.ready = false;
      element.src = src;
    },
    show(width, ids, item) {
      answer(null);
      if (!frame.ready) return Promise.resolve(null);
      request += 1;
      const asked = request;
      const shown = new Promise<Size | null>((done) => {
        waiting = done;
      });
      const copy = item === undefined ? {} : { item };
      // Not asked once a newer show or the end of the carry took its place.
      const ask = (): void => {
        if (asked !== request || !waiting) return;
        sendEdit(frame, { type: 'only', request, ids: [...ids], ...copy });
      };
      // The first frame lays the new width out; the second begins after it.
      if (widen(width)) requestAnimationFrame(() => requestAnimationFrame(ask));
      else ask();
      return shown;
    },
    hide() {
      picture.hidden = true;
      answer(null);
    },
  };
}
