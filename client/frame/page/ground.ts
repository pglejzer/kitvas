// The colour a draft's page paints its canvas with: its root's, else the body's, which the browser
// takes for the canvas. The studio paints the frame's own backdrop with it, so wherever the page's
// picture does not cover the frame (a zoom it has not caught up with, a rounded edge), the page's
// colour shows and not white.

/** What the browser computes for a background with no colour. */
const CLEAR = new Set(['transparent', 'rgba(0, 0, 0, 0)']);

/** The page's ground; `undefined` when it paints none, so the frame keeps a page's white. */
export function groundOf(doc: Document): string | undefined {
  for (const element of [doc.documentElement, doc.body]) {
    const colour = element ? doc.defaultView?.getComputedStyle(element).backgroundColor : undefined;
    if (colour && !CLEAR.has(colour)) return colour;
  }
  return undefined;
}
