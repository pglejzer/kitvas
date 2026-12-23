// The theme sheet a package leaves to another one: a package whose own style sheets read custom
// properties (`var(--x)` with no fallback) that none of its sheets sets takes the declared sheet of
// an installed package that sets most of them. Names are read as text: no class, no selector.
// It never picks among a package's several sheets (only the one its manifest declares, `rootStyles`).

import type { PackageSource } from '../../source.ts';
import { filesUnder, rootStyles } from './modules.ts';

const COMMENT = /\/\*[\s\S]*?\*\//g;
const READ = /var\(\s*(--[^\s,)]+)\s*\)/g;
const SET = /(--[\w-]+)\s*:/g;

/** The first group of every match of `pattern` in `text`, comments left out. */
const namesIn = (pattern: RegExp, text: string): string[] =>
  [...text.replace(COMMENT, () => '').matchAll(pattern)].flatMap((found) => found[1] ?? []);

/** The text of every `.css` file of a source. */
const sheetsOf = (source: PackageSource): string[] =>
  filesUnder(source, '')
    .filter((path) => path.endsWith('.css'))
    .flatMap((path) => source.read(path) ?? []);

/** The custom properties the sheets of `source` read with no fallback and none of them sets. */
export function unsetNames(source: PackageSource): string[] {
  const sheets = sheetsOf(source);
  const set = new Set(sheets.flatMap((text) => namesIn(SET, text)));
  return [...new Set(sheets.flatMap((text) => namesIn(READ, text)))]
    .filter((name) => !set.has(name))
    .sort();
}

/** The custom properties a package's declared sheet sets, with that sheet's path. */
function declared(other: PackageSource): { path: string; sets: Set<string> } | undefined {
  const path = rootStyles(other)[0];
  const text = path === undefined ? undefined : other.read(path.slice(other.name.length + 1));
  return path === undefined || text === undefined
    ? undefined
    : { path, sets: new Set(namesIn(SET, text)) };
}

/**
 * The declared sheet of the one package among `others` that sets most of the names `source` leaves
 * unset, as `<package>/<file>.css`; none when no package sets one or two cover the same number.
 */
export function themeSheet(source: PackageSource, others: PackageSource[]): string[] {
  const unset = unsetNames(source);
  const covers = others.flatMap((other) => {
    const sheet = declared(other);
    const count = sheet === undefined ? 0 : unset.filter((name) => sheet.sets.has(name)).length;
    return sheet === undefined || count === 0 ? [] : [{ path: sheet.path, count }];
  });
  const most = Math.max(0, ...covers.map((one) => one.count));
  const best = covers.filter((one) => one.count === most);
  return best.length === 1 && best[0] !== undefined ? [best[0].path] : [];
}

/** How many of the names `source` leaves unset the `sheet` taken from `others` does not set either. */
export function unsetLeft(source: PackageSource, others: PackageSource[], sheet: string[]): number {
  const sets = new Set(
    others.flatMap((other) => {
      const own = declared(other);
      return own !== undefined && sheet.includes(own.path) ? [...own.sets] : [];
    }),
  );
  return unsetNames(source).filter((name) => !sets.has(name)).length;
}
