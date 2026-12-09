// The colour a draft's page paints its canvas with: its root's, else the body's, which the browser
// takes for the canvas. The studio paints the frame's own backdrop with it, so wherever the page's
// picture does not cover the frame (a zoom it has not caught up with, a rounded edge), the page's
// colour shows and not white. And the ground an element carried onto the board stands on.

import type { Ground } from '../../channel/guards.ts';

/** What the browser computes for a background with no colour. */
const CLEAR = new Set(['transparent', 'rgba(0, 0, 0, 0)']);

/** The canvas of a page that paints none: the light scheme's, which the board's frames keep. */
const WHITE = 'rgb(255, 255, 255)';

/** The page's ground; `undefined` when it paints none, so the frame keeps a page's white. */
export function groundOf(doc: Document): string | undefined {
  for (const element of [doc.documentElement, doc.body]) {
    const colour = element ? doc.defaultView?.getComputedStyle(element).backgroundColor : undefined;
    if (colour && !CLEAR.has(colour)) return colour;
  }
  return undefined;
}

/**
 * What the board paints behind an element carried out of its page (ADR 0149): the colour of the
 * nearest element around it that paints one, the page's white when none does, in the element's
 * own corners. `null` for an element that paints a background of its own: it shows on the canvas
 * as it is. Read while nothing of the board's own clears what is around it.
 */
export function groundUnder(element: Element): Ground | null {
  const view = element.ownerDocument.defaultView;
  if (!view) return null;
  const own = view.getComputedStyle(element);
  if (!CLEAR.has(own.backgroundColor) || own.backgroundImage !== 'none') return null;
  let colour = WHITE;
  for (let at = element.parentElement; at !== null; at = at.parentElement) {
    const painted = view.getComputedStyle(at).backgroundColor;
    if (CLEAR.has(painted)) continue;
    colour = painted;
    break;
  }
  return { colour, radius: own.borderRadius };
}
