// What a build needs from a project kit besides kit.json: where its components live, which files
// count for the cache key, which hold class names, and the import paths of its providers.

import { join } from 'node:path';
import { serializeJson } from '../../drafts/index.ts';
import {
  ADDITION_FILES,
  isOwnPackageStyle,
  isWrittenKit,
  type LoadedKit,
  PROJECT_PATH,
  runsItsSource,
} from '../../kit/index.ts';
import {
  ENV_FILES,
  PLUGIN_ROOT,
  packageDirFrom,
  TAILWIND_FILE,
  type TailwindFile,
} from '../../shared/index.ts';
import { CANDIDATE_LIMITS } from '../domain/candidates.ts';
import type { MountBinding, MountProvider } from '../domain/provider-source.ts';
import { inlineUrls } from '../domain/style-blocks.ts';
import type { BuildFs } from '../ports/build-fs.ts';
import type { UtilityCss, UtilityOutput } from '../ports/utility-css.ts';

const inProject = (project: string, relPath: string): string =>
  join(project, ...relPath.split('/'));

/** How a module path of the project may be spelled on disk: `src/theme` is `src/theme.ts`, … */
const MODULE_ENDINGS = [
  '',
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '/index.ts',
  '/index.tsx',
  '/index.js',
  '/index.jsx',
];

/**
 * The import path for a provider's or a binding's `from`. A project path (C1 `PROJECT_PATH`) that
 * names a module of the project becomes its absolute path with forward slashes, which esbuild
 * takes from every working folder; `@kit` and package specifiers stay as they are.
 */
export function importPath(fs: BuildFs, project: string | undefined, from: string): string {
  if (project === undefined || !PROJECT_PATH.test(from)) return from;
  const base = inProject(project, from);
  return MODULE_ENDINGS.some((ending) => fs.exists(base + ending))
    ? base.split('\\').join('/')
    : from;
}

/** The packages that hold a router of React, by the names a project installs. */
const ROUTERS = ['react-router', 'react-router-dom', '@tanstack/react-router', 'gatsby'];

/** Stands around every other provider, which may read the address too (ADR 0190). */
const ROUTED: MountProvider = {
  from: join(PLUGIN_ROOT, 'client', 'routers', 'root.ts'),
  name: 'Routed',
  isDefault: false,
  props: {},
};

/**
 * The providers of a generated entry: the root of the routers for a project that has one, then the
 * kit's own with their bindings.
 */
export function mountProviders(fs: BuildFs, loaded: LoadedKit): MountProvider[] {
  const resolve = (from: string): string => importPath(fs, loaded.project, from);
  const { project } = loaded;
  const routed =
    project !== undefined && ROUTERS.some((name) => packageDirFrom(project, name) !== undefined);
  const own = loaded.kit.runtime.providers.map((provider) => ({
    from: resolve(provider.import.from),
    name: provider.import.name,
    isDefault: provider.import.default === true,
    props: provider.props,
    bindings: bound(provider.bindings),
    themes: Object.entries(provider.themes ?? {}).map(([theme, set]) => ({
      theme,
      props: set.props,
      bindings: bound(set.bindings),
    })),
  }));
  return routed ? [ROUTED, ...own] : own;
  function bound(bindings: Record<string, { from: string; name: string }>): MountBinding[] {
    return Object.entries(bindings).map(([prop, binding]) => ({
      prop,
      from: resolve(binding.from),
      name: binding.name,
    }));
  }
}

/** The folder of the project whose own files the kit runs: a repo kit's, and a `code` one's (`runs`). */
function sourceDir({ project, kit: { source } }: LoadedKit): string | undefined {
  const runs = source.type === 'repo' || (source.type === 'code' && source.runs !== undefined);
  if (project === undefined || !runs || source.path === undefined) return undefined;
  return inProject(project, source.path);
}

/** Where the package is installed, or would be. */
const packageFolder = (project: string, name: string): string =>
  packageDirFrom(project, name) ?? join(project, 'node_modules', ...name.split('/'));

/**
 * What of the project counts for a build's cache key besides the kit folder, which holds a written
 * kit's components: every file of the folder whose files the kit runs; the `package.json` of a
 * package whose code the kit runs (an npm kit, a compiled one of a Vue package), so an upgrade of
 * the package builds again; the kit's additions folder, for any kit that has one; the project files
 * kit.json names (a provider, its bindings, a style import).
 */
export function projectInputs(fs: BuildFs, loaded: LoadedKit): { dirs: string[]; files: string[] } {
  const dirs = [sourceDir(loaded), loaded.additionsDir].filter((dir) => dir !== undefined);
  const { project, kit } = loaded;
  if (project === undefined) return { dirs, files: [] };
  // The bundle holds the public variables of these files (ADR 0095).
  const env = ENV_FILES.map((name) => join(project, name));
  const name = 'package' in kit.source && runsItsSource(kit) ? kit.source.package : undefined;
  const manifest = name === undefined ? [] : [join(packageFolder(project, name), 'package.json')];
  return { dirs, files: [...manifest, ...env, ...namedFiles(fs, loaded, project)] };
}

/**
 * The files of the project that kit.json's providers, bindings and style imports point at, a style
 * file of the package a `code` kit was compiled from included.
 */
function namedFiles(fs: BuildFs, { kit }: LoadedKit, project: string): string[] {
  const { providers, styles } = kit.runtime;
  const bound = (bindings: Record<string, { from: string }>): string[] =>
    Object.values(bindings).map((binding) => binding.from);
  const froms = [
    ...providers.flatMap((provider) => [
      provider.import.from,
      ...bound(provider.bindings),
      ...Object.values(provider.themes ?? {}).flatMap((set) => bound(set.bindings)),
    ]),
    ...styles.imports,
  ].filter((from) => PROJECT_PATH.test(from) || isOwnPackageStyle(kit, from));
  const found = froms.flatMap((from) => {
    const base = inProject(project, from);
    const file = MODULE_ENDINGS.map((ending) => base + ending).find(
      (path) => fs.digest(path) !== null,
    );
    return file === undefined ? [] : [file];
  });
  return [...new Set(found)];
}

const SCRIPTS = {
  folder: /\.(tsx|ts|jsx|js|vue)$/,
  npm: /\.(js|mjs)$/,
  written: /\.(tsx|ts)$/,
};

/** The `@font-face` rules of the typefaces the project's themes use, in the additions folder. */
const FONTS_FILE = 'fonts.css';

/** That sheet with its font files in it; empty when the project adds no typeface. */
export function addedFonts(fs: BuildFs, { additionsDir }: LoadedKit): string {
  if (additionsDir === undefined) return '';
  return inlineUrls(fs.readText(join(additionsDir, FONTS_FILE)) ?? '', additionsDir, (file) =>
    fs.exists(file) ? fs.readBytes(file) : undefined,
  );
}

/** Absolute files of the kit's components, its additions' included, that may hold class names. */
export function componentSources(fs: BuildFs, loaded: LoadedKit): string[] {
  return [...ownSources(fs, loaded), ...additionSources(fs, loaded)];
}

/** The scripts of the kit's additions (`.kitvas/additions/<id>/components/`). */
function additionSources(fs: BuildFs, loaded: LoadedKit): string[] {
  if (loaded.additionsDir === undefined) return [];
  const dir = join(loaded.additionsDir, ADDITION_FILES);
  return fs
    .listFiles(dir)
    .filter((relPath) => SCRIPTS.written.test(relPath) && !relPath.endsWith('.d.ts'))
    .map((relPath) => join(dir, ...relPath.split('/')));
}

/** The kit's own scripts: of the folder it runs, of its `components/`, of its package. */
function ownSources(fs: BuildFs, loaded: LoadedKit): string[] {
  const { project, kit } = loaded;
  const folder = sourceDir(loaded);
  return [
    ...(folder === undefined ? [] : scriptsOf(fs, folder, SCRIPTS.folder)),
    ...(isWrittenKit(kit) ? scriptsOf(fs, join(loaded.dir, 'components'), SCRIPTS.written) : []),
    ...(project !== undefined && kit.source.type === 'npm'
      ? scriptsOf(fs, packageFolder(project, kit.source.package), SCRIPTS.npm)
      : []),
  ];
}

function scriptsOf(fs: BuildFs, dir: string, scripts: RegExp): string[] {
  return fs
    .listFiles(dir)
    .filter(
      (relPath) =>
        scripts.test(relPath) &&
        !relPath.endsWith('.d.ts') &&
        !relPath.split('/').includes('node_modules'),
    )
    .map((relPath) => join(dir, ...relPath.split('/')));
}

/**
 * Custom properties a utility build must define even when no class uses them: every variable the
 * kit's tokens point at (so `--kit-*` always resolves), then the ones a caller asks for.
 */
export const probeNames = (loaded: LoadedKit, extra: string[] = []): string[] => [
  ...new Set([...Object.values(loaded.cssVarMap), ...extra]),
];

/**
 * Tailwind's CSS for a kit with `runtime.styles.tailwind`; `undefined` for every other kit. `own`
 * are the build's own sources (the draft's TSX, the catalog's examples); they go first, so the cap
 * on files never drops them.
 */
export function utilityBuild(
  utility: UtilityCss,
  fs: BuildFs,
  loaded: LoadedKit,
  own: string[],
  probe: string[],
): Promise<UtilityOutput> | undefined {
  const tailwind = loaded.kit.runtime.styles.tailwind;
  if (tailwind === undefined || loaded.project === undefined) return undefined;
  const sources = [...own, ...componentSources(fs, loaded)].slice(0, CANDIDATE_LIMITS.files);
  return utility.build({
    project: loaded.project,
    entry: inProject(loaded.project, tailwind.entry),
    sources,
    probe,
  });
}

/**
 * The Tailwind file (`TAILWIND_FILE`) of the build folder `dir`, a draft version or a catalog: what
 * its utility build left unexplained and the project's Tailwind facts. Removed for a kit without
 * Tailwind.
 */
export function writeTailwindFile(
  fs: BuildFs,
  dir: string,
  utility: UtilityOutput | undefined,
): void {
  const file = join(dir, ...TAILWIND_FILE.split('/'));
  if (utility === undefined) {
    fs.remove(file);
    return;
  }
  const facts: TailwindFile = {
    schemaVersion: 2,
    unknown: utility.unknown,
    theme: utility.theme ?? null,
  };
  fs.writeText(file, serializeJson(facts));
}

/** Sheets in order, each on its own lines, empty ones left out. */
export const joinSheets = (parts: string[]): string =>
  parts.filter((part) => part.trim() !== '').join('\n');

/** True when both lists hold the same files in the same order. */
export const sameFiles = (a: string[], b: string[]): boolean =>
  a.length === b.length && a.every((file, index) => file === b[index]);
