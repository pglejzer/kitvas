// Whether a page draws a font family: a face it loaded or one installed on the machine. A family
// that is neither falls back to another font, so its text measures as that fallback does.

type Page = import('playwright-core').Page;

/**
 * Runs in the page (it uses nothing from this module), once the page's fonts are ready: whether
 * the page draws `family`. A sample is measured in the family with a fallback behind it and in the
 * fallback alone, for two fallbacks of other widths; a family that draws changes one of them. A
 * generic family (`serif`, `ui-monospace` and the rest) always draws, and so do the two vendor
 * names of `system-ui` a stack starts with to fall through to the next family elsewhere.
 */
export function fontDraws(family: string): boolean {
  const generic = new Set([
    'serif',
    'sans-serif',
    'monospace',
    'system-ui',
    'cursive',
    'fantasy',
    'math',
    'emoji',
    'fangsong',
    '-apple-system',
    'blinkmacsystemfont',
  ]);
  const name = family.trim().toLowerCase();
  if (generic.has(name) || name.startsWith('ui-')) return true;
  const context = document.createElement('canvas').getContext('2d');
  // Nothing to measure with: a read that failed never blames the kit.
  if (context === null) return true;
  const sample = 'mmmmmmmmmmlli WQ@ 0123456789';
  const width = (font: string): number => {
    context.font = font;
    return context.measureText(sample).width;
  };
  const named = `"${family.replace(/["\\]/g, '\\$&')}"`;
  return (
    width(`72px ${named}, monospace`) !== width('72px monospace') ||
    width(`72px ${named}, serif`) !== width('72px serif')
  );
}

/**
 * Runs in the page: asks for each family's face, so one the page declares and no text uses yet is
 * loaded too, then waits for every font of the page.
 */
async function loadFamilies(families: string[]): Promise<void> {
  await Promise.all(
    families.map((family) =>
      document.fonts.load(`72px "${family.replace(/["\\]/g, '\\$&')}"`).catch(() => []),
    ),
  );
  await document.fonts.ready;
}

/** Whether the page draws each family; one that cannot be read counts as drawn. */
export async function drawnFonts(
  page: Page,
  families: readonly string[],
): Promise<Record<string, boolean>> {
  await page.evaluate(loadFamilies, [...families]).catch(() => undefined);
  const drawn: [string, boolean][] = [];
  for (const family of families) {
    drawn.push([family, await page.evaluate(fontDraws, family).catch(() => true)]);
  }
  return Object.fromEntries(drawn);
}
