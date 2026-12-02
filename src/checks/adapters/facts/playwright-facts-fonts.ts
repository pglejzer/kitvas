// The fonts a page asks for and cannot draw (`PageFacts.missingFonts`): the first family of the
// computed font of each element of the walk that holds text, each once, that the page neither
// loaded nor finds on the machine. Its text falls back to another font.

import { drawnFonts } from '../browser/font-draws.ts';
import type { FactsWindow } from './playwright-facts-walk.ts';

type Page = import('playwright-core').Page;

/**
 * Runs in the page, after the facts walk (it uses nothing from this module but the node list the
 * walk left on `window`): the first family of each text element's computed font, each once.
 */
export function readFirstFamilies(): string[] {
  const nodes = (window as unknown as FactsWindow).__KITVAS_NODES__ ?? [];
  const first = /^\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^,]*))/;
  const families = new Set<string>();
  for (const element of nodes) {
    const holdsText = Array.from(element.childNodes).some(
      (child) => child instanceof Text && (child.textContent ?? '').trim() !== '',
    );
    if (!holdsText) continue;
    const match = first.exec(getComputedStyle(element).fontFamily);
    const family = (match?.[1] ?? match?.[2] ?? match?.[3] ?? '').trim();
    if (family !== '') families.add(family);
  }
  return [...families];
}

/** The families of the page's text that it cannot draw, in the page's order. */
export async function readMissingFonts(page: Page): Promise<string[]> {
  const families = await page.evaluate(readFirstFamilies);
  const drawn = await drawnFonts(page, families);
  return families.filter((family) => drawn[family] === false);
}
