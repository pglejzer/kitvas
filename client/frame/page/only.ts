// The spare picture of a carry (plan 31, CB3). The moment a drag passes a card's edge the board
// shows the carried elements from the build the page already has: a spare frame of that build is
// told `only`, hides everything but the elements and what is inside them, scrolls the top left of
// the box around them to the view's top left and tells that box, and the studio cuts the frame
// down to it. Hidden by `visibility`, from one style element of the frame's own, so nothing moves
// in the layout and the elements keep the size, the look and the places they have in the page.
// `null` shows the whole page again, scrolled where it was. One copy of a list's element (FX4) is
// the box of that copy: the copies beside it show too, outside the cut. One element alone tells
// the ground it stood on as well, which the board paints behind it (ADR 0149).

import type { FrameBox } from '../../channel/canvas-protocol.ts';
import type { Ground } from '../../channel/guards.ts';
import { boxOf } from './canvas.ts';
import { groundUnder } from './ground.ts';

/**
 * The rules that hide everything in the body but the elements `at` selects and what is inside
 * them, with no ground of the page behind them: the picture is the elements alone. The protocol
 * lets only element ids through, which never leave the quotes of a selector.
 */
export function onlyCss(at: readonly string[]): string {
  const shown = at.join(', ');
  const kept = [...at, ...at.map((one) => `${one} *`)].join(', ');
  const clear = 'html, body{background:transparent!important}';
  return `${clear}body *:not(${kept}){visibility:hidden!important}${shown}{visibility:visible!important}`;
}

/** The box around the elements, in the view's pixels. */
function around(elements: readonly Element[]): FrameBox | null {
  const rects = elements.map((element) => element.getBoundingClientRect());
  const left = Math.min(...rects.map((rect) => rect.left));
  const top = Math.min(...rects.map((rect) => rect.top));
  const right = Math.max(...rects.map((rect) => rect.left + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.top + rect.height));
  return boxOf({ left, top, width: right - left, height: bottom - top });
}

export type Only = {
  /**
   * Shows the first element that carries each of `ids` alone and answers the box around them, with
   * the ground of one element alone; `null` with none of them, and for `null`. `item`, with one
   * id: copy `item` of it instead.
   */
  show(
    ids: readonly string[] | null,
    item?: number,
  ): { box: FrameBox; ground: Ground | null } | null;
};

export function createOnly(doc: Document): Only {
  const page = doc.documentElement;
  let sheet: HTMLStyleElement | null = null;
  /** Where the page was scrolled before it showed the elements alone. */
  let was = { left: 0, top: 0 };

  function whole(): void {
    if (!sheet) return;
    sheet.remove();
    sheet = null;
    page.scrollTo({ ...was, behavior: 'instant' });
  }

  return {
    show(ids, item) {
      const selectors = (ids ?? []).map((id) => `[data-ks="${id}"]`);
      const at = (selector: string): Element | null | undefined =>
        item === undefined ? doc.querySelector(selector) : doc.querySelectorAll(selector)[item];
      const elements = selectors.flatMap((selector) => at(selector) ?? []);
      if (ids === null || elements.length === 0) {
        whole();
        return null;
      }
      if (!sheet) {
        was = { left: page.scrollLeft, top: page.scrollTop };
        sheet = doc.createElement('style');
        (doc.head ?? page).append(sheet);
      }
      // Read on the page as it is: the ground the element stood on.
      sheet.textContent = '';
      const [one] = elements;
      const ground = one && elements.length === 1 ? groundUnder(one) : null;
      sheet.textContent = onlyCss(selectors);
      // At once: a page that scrolls smoothly would show the elements on their way.
      const corner = around(elements);
      page.scrollBy({ left: corner?.x ?? 0, top: corner?.y ?? 0, behavior: 'instant' });
      const box = around(elements);
      return box && { box, ground };
    },
  };
}
