// The `graphics` pass: each graphic with no text of its own (an inline svg, `role="img"`, a vector
// image, a vector background, a vector mask that a background colour paints) shot three times in its
// box, as it is, hidden and inverted, and how much of it stands out from what is behind it
// (`graphicShare`). Raster images are photos and screenshots and stay out, and so does a graphic
// with a background colour of its own and no mask, which the inverted shot would flip too, and a
// picture that fills its box (`fill`), which is a picture whatever its colour. The page is left as
// it was.
//
// Functions passed to `page.evaluate` run in the page: they use no name from outside themselves.

import { A11Y_GRAPHIC_CONTRAST } from '../../domain/guidelines/a11y.ts';
import type { PageFacts } from '../../domain/page/facts.ts';
import { graphicShare } from '../../domain/page/graphics.ts';
import { decodeIn } from '../images/playwright-images.ts';
import { CONTRAST_NODES_MAX, INK_MARK, readInk, shootBox, shootMarked } from './playwright-deep.ts';

type Page = import('playwright-core').Page;

type Candidate = { node: number; background: boolean };

const AT = `[${INK_MARK}]`;
/** Hides the marked graphic: its background image, or the element itself. */
const HIDE = {
  background: `${AT} { background-image: none !important; transition: none !important; }`,
  element: `${AT} { visibility: hidden !important; transition: none !important; }`,
};
const INVERT = `${AT} { filter: invert(1) !important; transition: none !important; }`;

/** Runs in the page: the listed nodes that draw a graphic of their own, at most `max`. */
function findGraphics(max: number): Candidate[] {
  const listed = (window as unknown as { __KITVAS_NODES__?: unknown }).__KITVAS_NODES__;
  const nodes: unknown[] = Array.isArray(listed) ? listed : [];
  const vector = /^data:image\/svg\+xml|\.svg([?#]|$)/i;
  const found: Candidate[] = [];
  nodes.forEach((element, node) => {
    if (found.length >= max || !(element instanceof Element) || !element.isConnected) return;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    const style = getComputedStyle(element);
    const masks = style as CSSStyleDeclaration & { webkitMaskImage?: string };
    const mask = /url\(["']?([^"')]*)/.exec(masks.maskImage || masks.webkitMaskImage || '')?.[1];
    if (mask !== undefined) {
      if (vector.test(mask) && (element.textContent ?? '').trim() === '') {
        found.push({ node, background: false });
      }
      return;
    }
    if (!/^transparent$|^rgba\(.*,\s*0\)$/.test(style.backgroundColor)) return;
    const url = /url\(["']?([^"')]*)/.exec(style.backgroundImage)?.[1];
    if (url !== undefined) {
      const bare = (element.textContent ?? '').trim() === '';
      if (vector.test(url) && bare) found.push({ node, background: true });
      return;
    }
    if (element instanceof HTMLImageElement) {
      if (vector.test(element.currentSrc || element.src)) found.push({ node, background: false });
      return;
    }
    const svg = element.tagName.toLowerCase() === 'svg' && !element.parentElement?.closest('svg');
    if (svg || element.getAttribute('role') === 'img') found.push({ node, background: false });
  });
  return found;
}

/** Each graphic's covered pixels and the share of them that do not stand out. */
export async function graphicsPass(page: Page): Promise<PageFacts['graphics']> {
  const graphics: PageFacts['graphics'] = [];
  for (const { node, background } of await page.evaluate(findGraphics, CONTRAST_NODES_MAX)) {
    const ink = await page.evaluate(readInk, node);
    if (ink === null) continue;
    const shown = await shootBox(page, ink.box);
    const hide = background ? HIDE.background : HIDE.element;
    const hidden = await shootMarked(page, node, ink.box, hide);
    const inverted = await shootMarked(page, node, ink.box, INVERT);
    const errors: string[] = [];
    const shownPixels = await decodeIn(page, shown, 'the shot', errors);
    const barePixels = await decodeIn(page, hidden, 'the shot without the graphic', errors);
    const invertedPixels = await decodeIn(page, inverted, 'the inverted shot', errors);
    if (shownPixels === undefined || barePixels === undefined || invertedPixels === undefined) {
      continue;
    }
    const limits = A11Y_GRAPHIC_CONTRAST.thresholds;
    const read = graphicShare(shownPixels, barePixels, invertedPixels, limits);
    if (read.covered > 0) graphics.push({ node, ...read });
  }
  return graphics;
}
