// What the pages of a kit's examples lack of icons and fonts, taken from the packages the project
// depends on: the person's application imports such sheets itself, often in a file kitvas does not
// read.

import { fontSheets } from '../domain/base/font-sheets.ts';
import { iconSheet } from '../domain/base/icon-sheet.ts';
import { withPackages } from '../domain/sources.ts';
import type { Lacking } from '../ports/draw.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import { recordOf } from './compile-described.ts';
import { declaredPackages } from './detect.ts';
import { fontFiles, packagesOf, styleFiles } from './new-base.ts';

/** The weight a browser gives headings and `strong`: a draft has them where no example does. */
const BOLD = 700;

/**
 * `runtime` of kit.json with the one sheet that draws the most of the icons `pages` lack, and the
 * sheets of the fonts they lack, bold among them, imported after its own, and their packages; as it
 * was when the project has none.
 */
export function withLackingSheets(
  files: ProjectSetup,
  runtime: Record<string, unknown>,
  pages: Lacking[],
): Record<string, unknown> {
  const classes = new Set(pages.flatMap((page) => page.classes));
  const fonts = new Map<string, number[]>();
  for (const { family, weights } of pages.flatMap((page) => page.fonts)) {
    fonts.set(family, [...new Set([...(fonts.get(family) ?? []), ...weights])]);
  }
  // Every sheet of every package is read for the icons, so only when a class is lacking.
  const icons =
    classes.size === 0 ? undefined : iconSheet(classes, styleFiles(files, declaredPackages(files)));
  const faces = fontFiles(files, [...fonts.keys()]);
  const found = [
    ...(icons === undefined ? [] : [icons]),
    ...[...fonts].flatMap(([family, weights]) => fontSheets([family], [...weights, BOLD], faces)),
  ];
  if (found.length === 0) return runtime;
  const styles = recordOf(runtime.styles);
  const own: unknown[] = Array.isArray(styles.imports) ? styles.imports : [];
  return {
    ...runtime,
    packages: withPackages(runtime.packages, packagesOf(files, found)),
    styles: { ...styles, imports: [...new Set([...own, ...found])] },
  };
}
