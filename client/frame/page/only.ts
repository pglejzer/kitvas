// The spare picture of a carry (plan 31, CB3). The moment a drag passes a card's edge the board
// shows the element from the build the page already has: a spare frame of that build is told
// `only`, hides everything but the element and what is inside it, scrolls the element's top left
// to the view's top left and tells the element's box, and the studio cuts the frame down to it.
// Hidden by `visibility`, from one style element of the frame's own, so nothing moves in the
// layout and the element keeps the size and the look it has in the page. `null` shows the whole
// page again, scrolled where it was.

import type { FrameBox } from '../../channel/canvas-protocol.ts';
import { boxOf } from './canvas.ts';

/**
 * The rules that hide everything in the body but the elements that carry `id` and what is inside
 * them. The protocol lets only an element id through, which never leaves the quotes.
 */
export function onlyCss(id: string): string {
  const at = `[data-ks="${id}"]`;
  return `body *:not(${at}, ${at} *){visibility:hidden!important}${at}{visibility:visible!important}`;
}

export type Only = {
  /** Shows the first element that carries `id` alone and answers its box; `null` with none. */
  show(id: string | null): FrameBox | null;
};

export function createOnly(doc: Document): Only {
  const page = doc.documentElement;
  let sheet: HTMLStyleElement | null = null;
  /** Where the page was scrolled before it showed one element. */
  let was = { left: 0, top: 0 };

  function whole(): void {
    if (!sheet) return;
    sheet.remove();
    sheet = null;
    page.scrollTo({ ...was, behavior: 'instant' });
  }

  return {
    show(id) {
      const element = id === null ? null : doc.querySelector(`[data-ks="${id}"]`);
      if (id === null || !element) {
        whole();
        return null;
      }
      if (!sheet) {
        was = { left: page.scrollLeft, top: page.scrollTop };
        sheet = doc.createElement('style');
        (doc.head ?? page).append(sheet);
      }
      sheet.textContent = onlyCss(id);
      // At once: a page that scrolls smoothly would show the element on its way.
      const { left, top } = element.getBoundingClientRect();
      page.scrollBy({ left, top, behavior: 'instant' });
      return boxOf(element.getBoundingClientRect());
    },
  };
}
