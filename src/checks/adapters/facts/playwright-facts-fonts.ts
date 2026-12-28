// The fonts a page asks for: the first family of the computed font of each element that holds text,
// each once with the weights its text has. `PageFacts.missingFonts` are those it cannot draw, that
// the page neither loaded nor finds on the machine; `InspectReport.lacking` those no sheet of the
// page has, whatever the machine has.

import type { Lacking } from '../../../kit/index.ts';
import { drawnFonts } from '../browser/font-draws.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';

type Page = import('playwright-core').Page;

/**
 * Runs in the page (it uses nothing from this module): the first family of each text element's
 * computed font, each once with its weights. The elements are those the facts walk left on `window`;
 * on a page without the walk, every one with a box.
 */
function readFirstFamilies(): Lacking['fonts'] {
  const nodes =
    (window as unknown as FactsWindow).__KITVAS_NODES__ ??
    [...document.querySelectorAll('body, body *')].filter((one) => one.getClientRects().length > 0);
  const first = /^\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^,]*))/;
  const families = new Map<string, Set<number>>();
  for (const element of nodes) {
    const holdsText = Array.from(element.childNodes).some(
      (child) => child instanceof Text && (child.textContent ?? '').trim() !== '',
    );
    if (!holdsText) continue;
    const { fontFamily, fontWeight } = getComputedStyle(element);
    const match = first.exec(fontFamily);
    const family = (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim();
    if (family === '') continue;
    families.set(family, (families.get(family) ?? new Set<number>()).add(Number(fontWeight)));
  }
  return [...families].map(([family, weights]) => ({ family, weights: [...weights] }));
}

/** The families of the page's text that it cannot draw, in the page's order. */
export async function readMissingFonts(page: Page): Promise<string[]> {
  const families = (await page.evaluate(readFirstFamilies)).map((one) => one.family);
  const drawn = await drawnFonts(page, families);
  return families.filter((family) => drawn[family] === false);
}

/** The fonts of the page's text that no sheet of the page has, in the page's order. */
export async function readLackingFonts(page: Page): Promise<Lacking['fonts']> {
  const fonts = await page.evaluate(readFirstFamilies);
  const faces = await page.evaluate(() =>
    [...document.fonts].map(({ family }) => family.replace(/^(["'])(.*)\1$/, '$2')),
  );
  return fonts.filter(({ family }) => !faces.includes(family));
}
