// The sheet that draws the icons a kit's pages lack: an icon font's sheet draws a glyph before an
// element of the icon's class. Pure.

import type { StyleFile } from './font-sheets.ts';
import { COMMENT, RULE } from './theme-sheet.ts';

/** A selector for what stands before an element of one class, the class captured. */
const BEFORE = /^\.([\w-]+)::?before$/;
/** A declaration that puts something there: not an empty text, `none` or `normal`. */
const DRAWS = /(?:^|;)\s*content\s*:\s*(?!\s|""|''|none\b|normal\b)/;

/** How many of `classes` the sheet `text` draws something before. */
function givenBy(text: string, classes: ReadonlySet<string>): number {
  const given = new Set<string>();
  for (const [, selectors = '', body = ''] of text.replace(COMMENT, () => '').matchAll(RULE)) {
    if (!DRAWS.test(body)) continue;
    for (const selector of selectors.split(',')) {
      const name = BEFORE.exec(selector.trim())?.[1];
      if (name !== undefined && classes.has(name)) given.add(name);
    }
  }
  return given.size;
}

/**
 * The path of the sheet among `sheets` that draws the most of `classes`; of equals the smaller one,
 * so a minified sheet wins over its source, then the first by path. Undefined when none draws any.
 */
export function iconSheet(classes: ReadonlySet<string>, sheets: StyleFile[]): string | undefined {
  const [best] = sheets
    .map(({ path, text }) => ({ path, size: text.length, given: givenBy(text, classes) }))
    .filter((one) => one.given > 0)
    .sort((a, b) => b.given - a.given || a.size - b.size || (a.path < b.path ? -1 : 1));
  return best?.path;
}
