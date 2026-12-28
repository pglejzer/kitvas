// Where a compiled Angular package's modules, entry points and declaration files are: read from
// its folder and its manifest (`../read-package.ts` reads the declarations in them).

import type { PackageSource } from '../../../source.ts';
import { isRecord } from '../literal.ts';
import { unwrapped } from './decorated.ts';

export type Module = { file: string; text: string };

/** The package's modules, each with its text: its fesm2022 files, test harnesses left out. */
export function modulesOf(source: PackageSource): Module[] {
  return source
    .list('fesm2022')
    .filter((name) => name.endsWith('.mjs') && !/testing|harness/.test(name))
    .map((name) => `fesm2022/${name}`)
    .map((file) => ({ file, text: unwrapped(spaced(source.read(file) ?? '')) }));
}

/** A module's text, each leading tab as two spaces: the indent the class reader reads. */
const spaced = (text: string): string => text.replace(/^\t+/gm, (tabs) => '  '.repeat(tabs.length));

/**
 * The names the package offers: what the `export { … }` lines of its entry points list. A module
 * whose name starts with `_` is a chunk the entry points share, not an entry point. A local export
 * offers its class (`export { A as B }` is `A`); one from a chunk offers the name it gives
 * (`export { a as B } from './chunk'` is `B`). Each name with the entry point of the first module
 * that offers it, from `entries`; the package's name, `home`, for a module no entry names.
 */
export function offeredBy(
  modules: Module[],
  entries: ReadonlyMap<string, string>,
  home: string,
): Map<string, string> {
  const offered = new Map<string, string>();
  for (const { file, text } of modules) {
    if (file.startsWith('fesm2022/_')) continue;
    for (const [, list, from] of text.matchAll(/^export \{([^}]*)\}( from )?/gm))
      for (const one of (list ?? '').split(',')) {
        const names = one.trim().split(/\s+as\s+/);
        const name = from === undefined ? names[0] : names.at(-1);
        if (name && !offered.has(name)) offered.set(name, entries.get(file) ?? home);
      }
  }
  return offered;
}

/** The value of the manifest's field `name`; undefined when it has none or does not parse. */
function manifestField(source: PackageSource, name: string): unknown {
  let manifest: unknown;
  try {
    manifest = JSON.parse(source.read('package.json') ?? '{}');
  } catch {
    // A manifest that does not parse names nothing.
    return undefined;
  }
  return isRecord(manifest) ? manifest[name] : undefined;
}

/** The packages the manifest's `dependencies` name: installed with the package. */
export function dependenciesOf(source: PackageSource): string[] {
  const named = manifestField(source, 'dependencies');
  return isRecord(named) ? Object.keys(named) : [];
}

/**
 * The manifest's `exports` entry points that are no test's, by name (`./button`); none when the
 * manifest names none or does not parse.
 */
function exportsOf(source: PackageSource): [string, unknown][] {
  const exports = manifestField(source, 'exports');
  if (!isRecord(exports)) return [];
  return Object.entries(exports).filter(
    ([key]) => key.startsWith('.') && !key.split('/').includes('testing'),
  );
}

/** A path the manifest names from the package's folder (`./x`) as a path of the source (`x`). */
const ownPath = (path: string): string => path.replace(/^\.\//, '');

/**
 * The module each entry point of the manifest's `exports` names, with the entry point's name
 * (`./button` of `@tiny/widgets` is `@tiny/widgets/button`). An entry for tests, and one that names
 * no module, are left out.
 */
export function entriesOf(source: PackageSource): Map<string, string> {
  const entries = new Map<string, string>();
  for (const [key, target] of exportsOf(source)) {
    const file = isRecord(target) ? target.default : target;
    if (typeof file !== 'string' || !file.endsWith('.mjs')) continue;
    entries.set(ownPath(file), `${source.name}${key.slice(1)}`);
  }
  return entries;
}

/**
 * The declaration file a relative module path (`./x.js`, `../y`) names from the file `from`, as a
 * path of the source.
 */
function declarationAt(from: string, path: string): string {
  const parts = from.split('/').slice(0, -1);
  for (const part of path.split('/')) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return `${parts.join('/').replace(/\.(?:d\.ts|js|mjs)$/, '')}.d.ts`;
}

/**
 * The text of each declaration file (`types`) the manifest's entry points name, and of each file
 * of the package one of those takes declarations from by a relative path (`from './x.js'`),
 * however far, once each: a build that shares types between entry points declares them there.
 */
export function typesOf(source: PackageSource): string[] {
  const named = exportsOf(source).flatMap(([, target]) =>
    isRecord(target) && typeof target.types === 'string' ? [ownPath(target.types)] : [],
  );
  const seen = new Set<string>();
  const texts: string[] = [];
  const visit = (file: string): void => {
    if (seen.has(file)) return;
    seen.add(file);
    const text = source.read(file);
    if (text === undefined) return;
    texts.push(text);
    for (const [, path = ''] of text.matchAll(/\bfrom ['"](\.{1,2}\/[^'"]+)['"]/g))
      visit(declarationAt(file, path));
  };
  for (const file of named) visit(file);
  return texts;
}
