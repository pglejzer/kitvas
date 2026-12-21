// The spacing, radii and shadows of the elements under a selector, counted by value in the page
// (`collectStyles`, which `kit scan` runs too) and cut to the size of `StyleCounts`.

import { type StyleCounts, sumCounts } from '../../domain/scan/style-counts.ts';
import { collectStyles } from './playwright-scan-styles.ts';

type Page = import('playwright-core').Page;

export async function readCounts(page: Page, root: string): Promise<StyleCounts> {
  const { spacing, radii, shadows } = await page.evaluate(collectStyles, {
    root,
    keep: 64,
    valueMax: 200,
    familyMax: 60,
    textMax: 80,
    elementsMax: 20_000,
    varsMax: 0,
    roleTags: [],
  });
  return sumCounts([{ spacing, radii, shadows }]);
}
