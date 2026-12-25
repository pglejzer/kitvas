// The style sheets the run adds to the page, which the package's own code may write for one
// instance and take away when that instance is destroyed: each instance the run mounts anew loses
// the sheet of the one before it, so the sheets are kept before each mount anew and read last.

import { WALK_SHEET } from '../../src/checks/domain/kit/original-page.ts';
import { isRecord } from '../../src/shared/values/guards.ts';
import { textOf } from './kept.ts';

/**
 * The text of each of `sheets` (the style elements the run added, in page order) that the
 * package's own code wrote: every one the framework did not add for a component. The framework
 * keeps the elements it adds in its styles host (`host`), by style text. A host that keeps them
 * otherwise tells none apart, so none is taken.
 */
function writtenBy(host: object, sheets: HTMLStyleElement[]): string[] {
  const inline: unknown = Reflect.get(host, 'inline');
  if (!(inline instanceof Map)) return [];
  const records: Iterable<unknown> = inline.values();
  const added = new Set<unknown>();
  for (const kept of records) {
    if (!isRecord(kept) || !Array.isArray(kept.elements)) continue;
    for (const element of kept.elements as unknown[]) added.add(element);
  }
  return sheets.filter((sheet) => !added.has(sheet)).map((sheet) => sheet.textContent ?? '');
}

/**
 * The sheets the run added to the page since `before` (the style elements the page held), the walk's
 * own left out, read with the package's own sheets (`writtenBy`, by the framework's styles `host`)
 * kept at each call of `keep`: what `read` answers holds each kept text no sheet of the page holds
 * now, once. A sheet the package's code gave the page with no element is one of its own.
 */
export function sheetsOf(
  host: object,
  before: Set<Element>,
): { keep(): void; read(): { css: string[]; written: string[] } } {
  const added = (): HTMLStyleElement[] =>
    [...document.querySelectorAll('style')].filter(
      (sheet) => !before.has(sheet) && !sheet.id.startsWith(WALK_SHEET),
    );
  const kept = new Set<string>();
  return {
    keep() {
      for (const text of writtenBy(host, added())) kept.add(text);
    },
    read() {
      const sheets = added();
      const adopted = document.adoptedStyleSheets.map(textOf);
      const texts = [...sheets.map((sheet) => sheet.textContent ?? ''), ...adopted];
      const gone = [...kept].filter((text) => !texts.includes(text));
      return {
        css: [...texts, ...gone],
        written: [...writtenBy(host, sheets), ...adopted, ...gone],
      };
    },
  };
}
