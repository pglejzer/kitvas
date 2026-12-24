// What an element shows and no markup holds, kept in the markup of an original for its page to set.

import { CANVAS_MARK } from '../../src/checks/domain/kit/original-page.ts';

/** Puts on `copy`, the copy of `own` in the markup, how far `own` is scrolled and what a canvas shows. */
export function keepShown(own: Element, copy: Element): void {
  if (own.scrollTop !== 0) copy.setAttribute('data-kv-prop-scroll-top', String(own.scrollTop));
  if (own.scrollLeft !== 0) copy.setAttribute('data-kv-prop-scroll-left', String(own.scrollLeft));
  if (!(own instanceof HTMLCanvasElement)) return;
  try {
    copy.setAttribute(CANVAS_MARK, own.toDataURL());
  } catch {
    // The browser lets nobody read a canvas that holds a picture of another place.
  }
}
