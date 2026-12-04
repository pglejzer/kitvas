// Use case: the base of a package kit, written by `kit new` itself before it compiles: the
// package's theme sheet in the styles, its custom properties as tokens that follow it, and the page
// sheet. A package with no theme sheet gets no base. `kit compile` never touches it.

import { themeProperties } from '../domain/base/theme-sheet.ts';
import { themeBase } from '../domain/base/theme-tokens.ts';
import type { Kit } from '../domain/contract.ts';
import { isPackageSpecifier } from '../domain/sources.ts';
import type { TextFile } from '../ports/kit-writer.ts';
import type { ProjectSetup } from '../ports/project-files.ts';

/** What `kit new` says of the base: the theme sheet it took (null: the package has none), the tokens. */
export type NewBase = { theme: string | null; tokens: number };

export const EMPTY_TOKENS: TextFile = { path: 'json/tokens.json', text: '{}\n' };

export type PackageBase = {
  report: NewBase;
  /** Files of the kit folder: the token file, and with a theme its map and the page sheet. */
  files: TextFile[];
  /** `source.styles`: the theme sheet, then the page sheet. */
  sourceStyles: string[];
  /** `runtime.styles`: the page sheet, and the theme sheet imported. */
  runtimeStyles: { files: string[]; imports: string[] };
  cssVars: { prefix: string; map: string } | undefined;
};

const PAGE = 'styles/page.css';
const MAP = 'json/css-var-map.json';
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/**
 * The base of the installed package `pkg`: its first theme sheet by path (a `.css` file whose every
 * rule is for the page's root and sets only custom properties, `node_modules` inside the package
 * left out, a path an import can name). `kitFolder` is the kit's folder from the project's root.
 */
export function packageBase(files: ProjectSetup, pkg: string, kitFolder: string): PackageBase {
  for (const { path, text } of files.packageStyles(pkg)) {
    const properties = isPackageSpecifier(`${pkg}/${path}`) ? themeProperties(text) : undefined;
    if (properties === undefined) continue;
    const theme = `node_modules/${pkg}/${path}`;
    const base = themeBase(properties);
    return {
      report: { theme, tokens: base.count },
      files: [
        { path: EMPTY_TOKENS.path, text: json(base.tokens) },
        { path: MAP, text: json(base.map) },
        { path: PAGE, text: base.page },
      ],
      sourceStyles: [theme, `${kitFolder}/${PAGE}`],
      runtimeStyles: { files: [PAGE], imports: [theme] },
      cssVars: { prefix: base.prefix, map: MAP },
    };
  }
  return {
    report: { theme: null, tokens: 0 },
    files: [EMPTY_TOKENS],
    sourceStyles: [],
    runtimeStyles: { files: [], imports: [] },
    cssVars: undefined,
  };
}

/** The skeleton with the base's styles and its map of tokens to the theme's properties. */
export const withBase = (kit: Kit, base: PackageBase): Kit => ({
  ...kit,
  runtime: { ...kit.runtime, styles: { ...kit.runtime.styles, ...base.runtimeStyles } },
  tokens: { ...kit.tokens, ...(base.cssVars === undefined ? {} : { cssVars: base.cssVars }) },
});
