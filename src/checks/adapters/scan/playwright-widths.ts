// `rework new --url` and `kit scan`: one live page walked through the widths, to find the exact pixel
// at which its layout changes and what changes there. The style sheets are not read (one of another
// origin cannot be, and a script may switch the layout): the page is measured. It opens as a phone,
// because a site that serves two pages gives its adapting one to a phone. Nothing is clicked.

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { ownPath } from '../../../shared/index.ts';
import {
  type LayoutWidth,
  layoutChanges,
  type SeenElement,
  WIDTHS_MAX,
} from '../../domain/scan/layout-widths.ts';
import { SCAN_HEIGHT, TEXT_MAX } from '../../domain/scan/scan-facts.ts';
import type { WidthsReport, WidthWalk } from '../../ports/browser.ts';
import { finishEntrances } from '../browser/settle.ts';
import { takeShot } from '../browser/tall-shot.ts';
import { type NoPage, openGuarded, withViewContext } from './playwright-scan-view.ts';
import { hasViewportMeta } from './playwright-survey.ts';

type PlaywrightBrowser = import('playwright-core').Browser;
type BrowserContext = import('playwright-core').BrowserContext;

/** Read first; where two neighbours differ, the change between them is looked for. */
const FIRST_WIDTHS = [360, 480, 600, 700, 768, 834, 900, 1024, 1100, 1200, 1280, 1440, 1920];
const PHONE_WIDTH = 390;
const DESKTOP_WIDTH = 1280;
/** The reads of one page, so the walk ends well within `SCAN_TIMEOUT_MS`. */
const READS_MAX = 48;
/** Wait at a new width, for the page's own script to draw. */
const REDRAW_MS = 200;
const READ_OPTIONS = {
  attribute: 'data-kitvas-width',
  /** The shown elements marked at the first read; the bar at the foot of a long page is one of them. */
  max: 1_500,
  textMax: TEXT_MAX,
};

/**
 * Runs in the page: the elements a person would name and the boxes that arrange them, as they stand
 * now. Each gets its mark once, `<read>-<place>`; what is past `max` at the first read gets an empty
 * one and stays out, so it is not taken for new at a later width.
 */
export function readLayout(options: {
  read: number;
  attribute: string;
  max: number;
  textMax: number;
}): SeenElement[] {
  const { read, attribute, max, textMax } = options;
  const kinds: [SeenElement['kind'], string][] = [
    ['heading', 'h1, h2, h3, h4, h5, h6, [role="heading"]'],
    ['button', 'button, summary, [role="button"], input[type="submit"], input[type="button"]'],
    ['link', 'a[href]'],
    ['field', 'input:not([type="hidden"]), select, textarea'],
    ['image', 'img, video, [role="img"]'],
    ['header', 'header'],
    ['nav', 'nav'],
    ['main', 'main'],
    ['footer', 'footer'],
    ['aside', 'aside'],
  ];
  const named = new Set(document.querySelectorAll(kinds.map(([, selector]) => selector).join()));
  // How many children of each element are, or hold, a named one.
  const held = new Map<Element, number>();
  const counted = new Set<Element>();
  for (const element of named) {
    let child = element;
    while (child.parentElement !== null && !counted.has(child)) {
      counted.add(child);
      held.set(child.parentElement, (held.get(child.parentElement) ?? 0) + 1);
      child = child.parentElement;
    }
  }

  const isShown = (element: Element): boolean => {
    // A box of `display: contents` draws nothing itself: it shows when something in it does.
    if (getComputedStyle(element).display === 'contents') {
      return Array.from(element.children).some(isShown);
    }
    const { width, height } = element.getBoundingClientRect();
    // At most 1 px: hidden for the eye, kept for a screen reader.
    if (width <= 1 || height <= 1) return false;
    return element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  };
  const textOf = (element: Element): string => {
    const label = ['aria-label', 'alt', 'placeholder']
      .map((name) => element.getAttribute(name) ?? '')
      .find((value) => value.trim() !== '');
    const words = label ?? (element.querySelector('h1, h2, h3') ?? element).textContent ?? '';
    return words.slice(0, 2_000).replace(/\s+/g, ' ').trim().slice(0, textMax);
  };

  const elements: SeenElement[] = [];
  let taken = 0;
  for (const [place, element] of Array.from(document.querySelectorAll('body *')).entries()) {
    const marked = element.hasAttribute(attribute);
    if (!marked && !named.has(element) && (held.get(element) ?? 0) < 2) continue;
    const shown = isShown(element);
    if (!marked) {
      if (shown) taken += 1;
      element.setAttribute(attribute, read === 0 && taken > max ? '' : `${read}-${place}`);
    }
    const id = element.getAttribute(attribute) ?? '';
    if (id === '') continue;
    const style = getComputedStyle(element);
    const { width, height } = element.getBoundingClientRect();
    const arranges = element.childElementCount > 1;
    // The computed tracks of a grid that is drawn are its columns, `300px 300px`.
    const tracks = style.gridTemplateColumns.replace(/\[[^\]]*\]/g, ' ').trim();
    elements.push({
      id,
      kind: kinds.find(([, selector]) => element.matches(selector))?.[0] ?? 'box',
      text: textOf(element),
      shown,
      // `relative` stands where `static` does.
      position: style.position === 'relative' ? 'static' : style.position,
      direction: arranges && style.display.includes('flex') ? style.flexDirection : 'column',
      columns: arranges && style.display.includes('grid') ? tracks.split(/\s+/).length : 1,
      ground: style.backgroundColor,
      type: style.fontSize,
      area: shown ? Math.round(width * height) : 0,
    });
  }
  return elements;
}

/**
 * The walk in one context. Each width found goes into `kept` once its two pictures are written, the
 * most changed first, so a walk that ends late still answers with those.
 */
async function walkIn(
  context: BrowserContext,
  input: WidthWalk,
  phone: boolean,
  kept: LayoutWidth[],
): Promise<NoPage | { state: 'ended' } | { state: 'no-viewport' }> {
  const visit = await openGuarded(context, input);
  if ('state' in visit) return visit;
  const { page, guard } = visit;
  if (phone && !(await page.evaluate(hasViewportMeta))) return { state: 'no-viewport' };

  let count = 0;
  const readAt = async (width: number): Promise<SeenElement[]> => {
    await page.setViewportSize({ width, height: SCAN_HEIGHT });
    await delay(REDRAW_MS);
    await page.evaluate(finishEntrances);
    const elements = await page.evaluate(readLayout, { ...READ_OPTIONS, read: count });
    count += 1;
    return elements;
  };

  type Read = { width: number; elements: SeenElement[] };
  type Found = { width: number; elements: number };
  const between = (low: Read, high: Read) => layoutChanges(low.elements, high.elements).elements;
  /** The widths between two reads at which the layout changes; none once the reads are used up. */
  const narrow = async (low: Read, high: Read): Promise<Found[]> => {
    const elements = between(low, high);
    if (elements === 0) return [];
    if (high.width - low.width === 1) return [{ width: high.width, elements }];
    if (count >= READS_MAX) return [];
    const width = Math.floor((low.width + high.width) / 2);
    const middle = { width, elements: await readAt(width) };
    return [...(await narrow(low, middle)), ...(await narrow(middle, high))];
  };

  const steps: { low: Read; high: Read }[] = [];
  let low: Read | undefined;
  for (const width of FIRST_WIDTHS) {
    const high = { width, elements: await readAt(width) };
    if (low !== undefined) steps.push({ low, high });
    low = high;
  }
  // The largest changes first: they are found before the reads are used up.
  steps.sort((a, b) => between(b.low, b.high) - between(a.low, a.high));
  const found: Found[] = [];
  for (const step of steps) found.push(...(await narrow(step.low, step.high)));
  found.sort((a, b) => b.elements - a.elements);

  const shoot = async (width: number): Promise<void> => {
    const file = join(input.shots, `${width}.png`);
    // The survey may have shot the page at this very width.
    if (!existsSync(ownPath(file))) await takeShot(page, file, { animations: 'disabled' });
  };
  for (const { width } of found) {
    if (kept.length === WIDTHS_MAX) break;
    // Read once more side by side: what moved by itself during the walk (a carousel) is no change.
    const before = await readAt(width - 1);
    const { changes } = layoutChanges(before, await readAt(width));
    if (changes.length === 0) continue;
    if (guard.refused !== undefined) return { state: 'blocked', url: guard.refused };
    await shoot(width);
    await readAt(width - 1);
    await shoot(width - 1);
    kept.push({ width, changes });
  }
  if (guard.refused !== undefined) return { state: 'blocked', url: guard.refused };
  return { state: 'ended' };
}

/** The widths at which one page changes its layout; whatever happens, the context is closed. */
export async function walkWidths(
  browser: PlaywrightBrowser,
  input: WidthWalk,
): Promise<WidthsReport> {
  const kept: LayoutWidth[] = [];
  const walk = (width: number) =>
    withViewContext(browser, { width, height: SCAN_HEIGHT }, (context) =>
      walkIn(context, input, width === PHONE_WIDTH, kept),
    );
  let end = await walk(PHONE_WIDTH);
  // A phone lays such a page out about 980 px wide at every width.
  if (end.state === 'no-viewport') end = await walk(DESKTOP_WIDTH);
  if (end.state === 'blocked') return end;
  if (end.state === 'failed' && kept.length === 0) return end;
  return { state: 'walked', widths: kept.sort((a, b) => a.width - b.width) };
}
