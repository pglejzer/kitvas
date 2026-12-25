// Use case: the base of a package kit, written by `kit new` itself before it compiles: the
// package's theme sheet in the styles, its custom properties as tokens that follow it, the sheets
// of the project's packages that load its fonts, and the page sheet. A package with no theme sheet
// gets no base here: `kit compile` gives it the one its code wrote into the page of its own run
// (`writtenBase`), or, for a kit that runs its source's code, the one its examples' pages hold
// (`drawnBase`), else the one the package exports as an object (a project folder's Sass variables
// count as one) or writes on one component's page (`exportedBase`), and never touches a base the
// kit has.

import { drawnProperties } from '../domain/base/drawn-theme.ts';
import { type ExportedObject, exportedTheme } from '../domain/base/exported-theme.ts';
import { fontSheets, type StyleFile } from '../domain/base/font-sheets.ts';
import { type ThemeProperty, themeProperties } from '../domain/base/theme-sheet.ts';
import { pageSheet, type ThemeBase, themeBase } from '../domain/base/theme-tokens.ts';
import type { Kit } from '../domain/contract.ts';
import { isPackageSpecifier, packageOf } from '../domain/sources.ts';
import type { TextFile } from '../ports/kit-writer.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import { declaredPackages } from './detect.ts';

/** What `kit new` says of the base: the theme sheet it took (null: the package has none), the tokens. */
export type NewBase = { theme: string | null; tokens: number };

export const EMPTY_TOKENS: TextFile = { path: 'json/tokens.json', text: '{}\n' };

export type PackageBase = {
  report: NewBase;
  /** Files of the kit folder: the token file, and with a theme its map and the page sheet. */
  files: TextFile[];
  /** `source.styles`: the theme sheet, the font sheets, then the page sheet. */
  sourceStyles: string[];
  /** `runtime.styles`: the page sheet, and the theme sheet and the font sheets imported. */
  runtimeStyles: { files: string[]; imports: string[] };
  /** `runtime.packages`: the packages the font sheets come from. */
  packages: { name: string; version: string }[];
  cssVars: { prefix: string; map: string } | undefined;
};

export const PAGE = 'styles/page.css';
const MAP = 'json/css-var-map.json';
const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/**
 * A theme's base in the kit folder: the token file, the map and the page sheet, and what kit.json
 * says of the map.
 */
export type BaseFiles = { files: TextFile[]; cssVars: { prefix: string; map: string } };

export const baseFiles = (base: ThemeBase): BaseFiles => ({
  files: [
    { path: EMPTY_TOKENS.path, text: json(base.tokens) },
    { path: MAP, text: json(base.map) },
    { path: PAGE, text: base.page },
  ],
  cssVars: { prefix: base.prefix, map: MAP },
});

/**
 * The base of the sheets a package's own code wrote into the page (`written`, in page order): the
 * custom properties of each of them that is a theme sheet, taken together, a property set twice
 * with its last value. Undefined when none of them is a theme sheet.
 */
export function writtenBase(written: string[]): BaseFiles | undefined {
  const properties = written.flatMap((sheet) => themeProperties(sheet) ?? []);
  return properties.length === 0 ? undefined : baseFiles(themeBase(properties));
}

/** A theme's files with the count of its tokens. `cssVars` undefined: the kit gets no map. */
type CountedBase = { files: TextFile[]; cssVars: BaseFiles['cssVars'] | undefined; count: number };

/**
 * A theme by its values alone: no map, since the page's root has none of its names, and the page
 * sheet of a kit with no theme.
 */
const valuesBase = ({ tokens, count }: ThemeBase): CountedBase => ({
  files: [
    { path: EMPTY_TOKENS.path, text: json(tokens) },
    { path: PAGE, text: pageSheet(undefined) },
  ],
  cssVars: undefined,
  count,
});

/**
 * The base of the pages a kit's examples drew: the theme they hold (`drawnProperties`), by its
 * values alone when none of it stands on their roots. Undefined when it gives no token.
 */
export function drawnBase(pages: ThemeProperty[][], components: string[]): CountedBase | undefined {
  const base = themeBase(drawnProperties(pages, components));
  if (base.count === 0) return undefined;
  if (Object.keys(base.map).length === 0) return valuesBase(base);
  return { ...baseFiles(base), count: base.count };
}

/**
 * The base of the theme object a package exports (`exportedTheme`), by its values alone; what one of
 * `pages` alone puts on its root (a component that writes the theme there) counts as an object too.
 * Undefined when it gives no token.
 */
export function exportedBase(
  objects: ExportedObject[],
  pages: ThemeProperty[][],
  painted: string[],
): CountedBase | undefined {
  const written = pages.map((page) =>
    page
      .filter((one) => !one.valueOnly)
      .map(({ name, value }) => ({ path: [name.slice('--'.length)], value })),
  );
  const base = themeBase(exportedTheme([...objects, ...written], painted));
  return base.count === 0 ? undefined : valuesBase(base);
}

/** The style files of the installed packages `names`, by import path, that an import can name. */
export const styleFiles = (files: ProjectSetup, names: string[]): StyleFile[] =>
  names
    .flatMap((name) =>
      files.packageStyles(name).map(({ path, text }) => ({ path: `${name}/${path}`, text })),
    )
    .filter(({ path }) => isPackageSpecifier(path));

/**
 * The style files of each package the project depends on whose name holds the name of one of
 * `families` (`Open Sans` as `open-sans`).
 */
export function fontFiles(files: ProjectSetup, families: string[]): StyleFile[] {
  const names = families.map((family) => family.toLowerCase().replace(/\s+/g, '-'));
  return styleFiles(
    files,
    declaredPackages(files).filter((name) => names.some((one) => name.includes(one))),
  );
}

/** The packages the sheets `imports` come from, each once with its installed version. */
export const packagesOf = (
  files: ProjectSetup,
  imports: string[],
): { name: string; version: string }[] =>
  [...new Set(imports.map(packageOf))].flatMap((name) => {
    const version = files.packageVersion(name);
    return version === undefined ? [] : [{ name, version }];
  });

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
    const { families, weights } = base.fonts;
    const fonts = fontSheets(families, weights, fontFiles(files, families));
    return {
      report: { theme, tokens: base.count },
      ...baseFiles(base),
      sourceStyles: [theme, ...fonts.map((font) => `node_modules/${font}`), `${kitFolder}/${PAGE}`],
      runtimeStyles: { files: [PAGE], imports: [theme, ...fonts] },
      packages: packagesOf(files, fonts),
    };
  }
  return {
    report: { theme: null, tokens: 0 },
    files: [EMPTY_TOKENS],
    sourceStyles: [],
    runtimeStyles: { files: [], imports: [] },
    packages: [],
    cssVars: undefined,
  };
}

/** The base with the `sheets` the package names for the whole of itself, before its own. */
export function withSheets(base: PackageBase, sheets: string[]): PackageBase {
  const { sourceStyles, runtimeStyles } = base;
  const added = sheets.filter((sheet) => !sourceStyles.includes(sheet));
  return {
    ...base,
    sourceStyles: [...added, ...sourceStyles],
    runtimeStyles: { ...runtimeStyles, imports: [...added, ...runtimeStyles.imports] },
  };
}

/** The skeleton with the base's styles, their packages and its map of tokens to the theme's properties. */
export const withBase = (kit: Kit, base: PackageBase): Kit => ({
  ...kit,
  runtime: {
    ...kit.runtime,
    packages: [...kit.runtime.packages, ...base.packages],
    styles: { ...kit.runtime.styles, ...base.runtimeStyles },
  },
  tokens: { ...kit.tokens, ...(base.cssVars === undefined ? {} : { cssVars: base.cssVars }) },
});
