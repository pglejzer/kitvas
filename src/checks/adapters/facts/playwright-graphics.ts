// The `graphics` pass: each graphic with no text of its own (an inline svg, `role="img"`, a vector
// image, a vector background, a vector mask that a background colour paints) shot three times, as it
// is, hidden and inverted (graphics that do not touch share their shots), and how much of it stands
// out from what is behind it
// (`graphicShare`). Raster images are photos and screenshots and stay out, and so does a graphic
// with a background colour of its own and no mask, which the inverted shot would flip too, a
// picture that fills its box (`fill`), which is a picture whatever its colour, and one in a control
// that is switched off, which WCAG 1.4.11 leaves out, and a backdrop: hidden from a screen reader,
// with text that stands on it. The page is left as it was.
//
// Functions passed to `page.evaluate` run in the page: they use no name from outside themselves.

import { A11Y_GRAPHIC_CONTRAST } from '../../domain/guidelines/a11y.ts';
import type { Pixels } from '../../domain/kit/look-score.ts';
import type { PageFacts } from '../../domain/page/facts.ts';
import { graphicShare } from '../../domain/page/graphics.ts';
import { settle } from '../browser/settle.ts';
import { STILL } from '../browser/still.ts';
import { pixelsIn } from '../images/playwright-images.ts';
import { CONTRAST_NODES_MAX, INK_MARK, markNode, readInk } from './playwright-deep.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';

type Page = import('playwright-core').Page;

type Candidate = { node: number; background: boolean };

const AT = `[${INK_MARK}]`;
/** Hides each marked graphic: a background one loses its image, any other is the element itself. */
const HIDE = `[${INK_MARK}="background"] { background-image: none !important; transition: none !important; }
[${INK_MARK}="element"] { visibility: hidden !important; transition: none !important; }`;
const INVERT = `${AT} { filter: invert(1) !important; transition: none !important; }`;

/** Runs in the page: the listed nodes that draw a graphic of their own, at most `max`. */
function findGraphics(max: number): Candidate[] {
  const scope = window as unknown as FactsWindow;
  const nodes = scope.__KITVAS_NODES__ ?? [];
  const tools = scope.__KITVAS_TOOLS__;
  const vector = /^data:image\/svg\+xml|\.svg([?#]|$)/i;
  const found: Candidate[] = [];
  nodes.forEach((element, node) => {
    if (found.length >= max || !(element instanceof Element) || !element.isConnected) return;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
    if (element.closest(':disabled, [aria-disabled="true"]') !== null) return;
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
  const range = document.createRange();
  /** A line of seen text that is not the graphic's own overlaps its box. */
  const stoodOn = (graphic: Element): boolean => {
    const box = graphic.getBoundingClientRect();
    const onBox = (rect: DOMRect): boolean =>
      rect.left < box.right &&
      box.left < rect.right &&
      rect.top < box.bottom &&
      box.top < rect.bottom;
    return nodes.some(
      (holder) =>
        !graphic.contains(holder) &&
        tools?.hidden(holder) !== true &&
        Array.from(holder.childNodes).some((child) => {
          if (!(child instanceof Text) || child.data.trim() === '') return false;
          range.selectNodeContents(child);
          return Array.from(range.getClientRects()).some(onBox);
        }),
    );
  };
  return found.filter(({ node }) => {
    const graphic = nodes[node];
    if (!graphic?.closest('[aria-hidden="true"]')) return true;
    return !stoodOn(graphic);
  });
}

type Box = [number, number, number, number];
type Seen = Candidate & { box: Box };

const touch = ([ax, ay, aw, ah]: Box, [bx, by, bw, bh]: Box): boolean =>
  ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah;

/** Runs in the page: scrolls so that the band from `top` to `bottom` stands in the middle of the window; its scroll and size. */
function showBand([top, bottom]: [number, number]): Box {
  const free = Math.max(0, (window.innerHeight - (bottom - top)) / 2);
  window.scrollTo({ top: top - free, left: 0, behavior: 'instant' });
  return [window.scrollX, window.scrollY, window.innerWidth, window.innerHeight];
}

/** Runs in the page: back to the top, where the passes before leave it. */
function scrollToTop(): void {
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}

/**
 * Graphics whose boxes do not touch (one changes the picture of the other) and that stand within
 * half a window's height go into one group, and a group is shot together.
 */
function groupGraphics(seen: Seen[], windowHeight: number): Seen[][] {
  const groups: Seen[][] = [];
  for (const one of seen) {
    const free = groups.find((group) => {
      const boxes = [...group, one].map(({ box }) => box);
      const top = Math.min(...boxes.map(([, y]) => y));
      const bottom = Math.max(...boxes.map(([, y, , height]) => y + height));
      return bottom - top <= windowHeight / 2 && !group.some((other) => touch(one.box, other.box));
    });
    if (free === undefined) groups.push([one]);
    else free.push(one);
  }
  return groups;
}

/**
 * Each graphic's covered pixels and the share of them that do not stand out. Every shot stays inside
 * the window: a shot that reaches past it gives the page a size of 1 x 1 px for a moment (`STILL`).
 */
export async function graphicsPass(page: Page): Promise<PageFacts['graphics']> {
  const seen: Seen[] = [];
  for (const found of await page.evaluate(findGraphics, CONTRAST_NODES_MAX)) {
    const ink = await page.evaluate(readInk, found.node);
    if (ink !== null) seen.push({ ...found, box: ink.box });
  }
  const reads = new Map<Seen, { covered: number; share: number }>();
  for (const group of groupGraphics(seen, page.viewportSize()?.height ?? 0)) {
    const top = Math.min(...group.map(({ box: [, y] }) => y));
    const bottom = Math.max(...group.map(({ box: [, y, , height] }) => y + height));
    const band: [number, number] = [top, bottom];
    const [scrollX, scrollY, width, height] = await page.evaluate(showBand, band);
    await page.evaluate(settle);
    // The part of each box that stands in the window, from the window's corner.
    const shown = group.flatMap((one): { one: Seen; box: Box }[] => {
      const left = Math.max(0, one.box[0] - scrollX);
      const over = Math.max(0, one.box[1] - scrollY);
      const right = Math.min(width, one.box[0] + one.box[2] - scrollX);
      const under = Math.min(height, one.box[1] + one.box[3] - scrollY);
      return right - left < 1 || under - over < 1
        ? []
        : [{ one, box: [left, over, right - left, under - over] }];
    });
    if (shown.length === 0) continue;
    const x = Math.floor(Math.min(...shown.map(({ box }) => box[0])));
    const y = Math.floor(Math.min(...shown.map(({ box }) => box[1])));
    const right = Math.ceil(Math.max(...shown.map(({ box }) => box[0] + box[2])));
    const low = Math.ceil(Math.max(...shown.map(({ box }) => box[1] + box[3])));
    const inShot = shown.map(
      ({ box }): Box => [
        Math.round(box[0] - x),
        Math.round(box[1] - y),
        Math.round(box[2]),
        Math.round(box[3]),
      ],
    );
    const shoot = async (): Promise<Pixels[]> =>
      pixelsIn(
        page,
        await page.screenshot({
          clip: { x, y, width: right - x, height: low - y },
          animations: 'disabled',
          style: STILL,
        }),
        inShot,
      );
    const nodes = group.map(({ node, background }) => ({
      index: node,
      value: background ? 'background' : 'element',
    }));
    const shootWith = async (sheet: string): Promise<Pixels[]> => {
      await page.evaluate(markNode, { nodes, mark: INK_MARK, sheet });
      try {
        return await shoot();
      } finally {
        await page.evaluate(markNode, { nodes, mark: INK_MARK, sheet: null });
      }
    };
    const plain = await shoot();
    const bare = await shootWith(HIDE);
    const inverted = await shootWith(INVERT);
    shown.forEach(({ one }, at) => {
      const [a, b, c] = [plain[at], bare[at], inverted[at]];
      if (a && b && c) reads.set(one, graphicShare(a, b, c, A11Y_GRAPHIC_CONTRAST.thresholds));
    });
  }
  await page.evaluate(scrollToTop);
  return seen.flatMap((one) => {
    const read = reads.get(one);
    return read !== undefined && read.covered > 0 ? [{ node: one.node, ...read }] : [];
  });
}
