// What a canvas shows, which no markup holds, kept in the markup of an original.

import { CANVAS_MARK } from '../../src/checks/domain/kit/original-page.ts';

/** Puts what `canvas` shows on `copy`, its copy in the markup, for the original's page to draw. */
export function keepDrawn(canvas: HTMLCanvasElement, copy: Element): void {
  try {
    copy.setAttribute(CANVAS_MARK, canvas.toDataURL());
  } catch {
    // The browser lets nobody read a canvas that holds a picture of another place.
  }
}
