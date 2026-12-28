// The spacing, radii, shadows and sizes of type of the elements under a selector, counted by value in
// the page (`collectStyles`, which `kit scan` runs too) and cut to the size of `StyleCounts`.

import { type StyleCounts, sumCounts } from '../../domain/scan/style-counts.ts';
import { collectStyles } from './playwright-scan-styles.ts';

type Page = import('playwright-core').Page;

export async function readCounts(page: Page, root: string): Promise<StyleCounts> {
  const { spacing, radii, shadows, type } = await page.evaluate(collectStyles, {
    root,
    keep: 64,
    valueMax: 200,
    familyMax: 60,
    textMax: 80,
    elementsMax: 20_000,
    varsMax: 0,
    roleTags: [],
  });
  // A tally of type is by family, line height and weight too: the sum joins the equal sizes.
  const sizes = type.map(({ size, count }) => ({ value: size, count }));
  return sumCounts([{ spacing, radii, shadows, sizes }]);
}
