// What kitvas reads of a Vue package without running it: whether it is one, the modules an
// application imports from it and its own sheet.

import type { PackageSource } from '../../source.ts';
import { isRecord } from '../angular/literal.ts';
import { filesUnder, importable, rootStyles } from '../react/modules.ts';

type Manifest = Record<string, unknown>;

/** Above this many keys a package has a subpath for each component beside its main entry. */
const KEYS_MAX = 40;

const SCRIPT = /\.(?:[mc]?[jt]s|[jt]sx)$/;
const TYPES = /\.d\.[mc]?ts$/;
const SHEET = /\.css$/;
/** A sheet's file with two endings. */
const FORM = /\.[^./]+\.css$/;
const ENDING = /\.[A-Za-z0-9]+$/;
/** The conditions of an `exports` value an import of an application takes. */
const CONDITIONS = new Set(['import', 'browser', 'module', 'default']);
/** How many of a package's files are read to tell what it is written for. */
const FILES_MAX = 40;
/** A subpath a package keeps for itself. */
const INTERNAL = /\/internals?(?:\/|$)/;
/** What may follow a path an import writes. */
const ENDINGS = ['', '.mjs', '.js', '/index.mjs', '/index.js'];
const SPECIFIER = /\b(?:from|import|require\()\s*['"]([^'"]+)['"]/g;
const OTHER_FRAMEWORK = /^(?:react(?:\/|$)|@angular\/)/;

export function manifestOf(source: PackageSource): Manifest {
  const manifest: unknown = JSON.parse(source.read('package.json') ?? '{}');
  return isRecord(manifest) ? manifest : {};
}

/** Whether a version range allows a version 3. */
function allowsThree(range: string): boolean {
  return range.split('||').some((part) => {
    const text = part.trim();
    if (/^(?:\*|x|latest)?$/.test(text)) return true;
    if (!text.startsWith('>')) return /^[\^~=v\s]*3(?!\d)/.test(text);
    const lower = Number(/\d+/.exec(text)?.[0]);
    const upper = /<=?\s*v?(\d+)/.exec(text)?.[1];
    return lower <= 3 && (upper === undefined || Number(upper) > 3);
  });
}

/**
 * `vue` 3 in `dependencies` or `peerDependencies`, and no other framework there. A manifest that
 * names no framework is judged by what the code of its main entry imports.
 */
export function readsVue(source: PackageSource): boolean {
  const manifest = manifestOf(source);
  const needs = [manifest.dependencies, manifest.peerDependencies].filter(isRecord);
  if (needs.some((group) => '@angular/core' in group || 'react' in group)) return false;
  if (!needs.some((group) => 'vue' in group)) return codeReadsVue(source, manifest);
  return needs.some((group) => typeof group.vue === 'string' && allowsThree(group.vue));
}

/**
 * The file of one of the package's own subpaths: by its `exports` key, else by a key with `*`, of
 * several the one Node takes: the most before the `*`, then the longest.
 */
function ownFile(subpaths: [string, unknown][] | undefined, subpath: string): string | undefined {
  if (subpaths === undefined) return subpath.slice(2);
  const [key, value] =
    subpaths.find(([one]) => one === subpath) ??
    subpaths
      .filter(([one]) => {
        const [head = '', tail] = one.split('*');
        return tail !== undefined && subpath.startsWith(head) && subpath.endsWith(tail);
      })
      .sort(([a], [b]) => b.indexOf('*') - a.indexOf('*') || b.length - a.length)[0] ??
    [];
  if (key === undefined) return undefined;
  const [head = '', tail = ''] = key.split('*');
  const part = subpath.slice(head.length, subpath.length - tail.length);
  return targetOf(value)?.replaceAll('*', () => part);
}

/** The file of the package an import of `specifier` in an application reaches. */
export const importedFile = (source: PackageSource, specifier: string): string | undefined =>
  ownFile(subpathsOf(manifestOf(source)), `.${specifier.slice(source.name.length)}`);

/**
 * Follows the main entry through the package's own files, breadth first, until one imports from
 * `vue` or from another framework.
 */
function codeReadsVue(source: PackageSource, manifest: Manifest): boolean {
  const subpaths = subpathsOf(manifest);
  const main =
    subpaths === undefined
      ? targetOf(manifest.module ?? manifest.main ?? 'index.js')
      : ownFile(subpaths, '.');
  const queue = main === undefined ? [] : [main];
  for (let at = 0; at < queue.length && at < FILES_MAX; at += 1) {
    const path = queue[at] ?? '';
    const file = ENDINGS.map((ending) => `${path}${ending}`).find(
      (one) => source.read(one) !== undefined,
    );
    if (file === undefined) continue;
    for (const [, taken = ''] of (source.read(file) ?? '').matchAll(SPECIFIER)) {
      if (taken === 'vue') return true;
      if (OTHER_FRAMEWORK.test(taken)) return false;
      let next: string | undefined;
      if (taken.startsWith('.')) next = new URL(taken, `file:///${file}`).pathname.slice(1);
      else if (taken === source.name || taken.startsWith(`${source.name}/`)) {
        next = ownFile(subpaths, `.${taken.slice(source.name.length)}`);
      }
      if (next !== undefined && !queue.includes(next)) queue.push(next);
    }
  }
  return false;
}

/** The file an import of an `exports` value reaches, without its `./`. */
function targetOf(value: unknown): string | undefined {
  if (typeof value === 'string') return value.replace(/^\.\//, () => '');
  let inner: unknown[] = [];
  if (Array.isArray(value)) inner = value;
  else if (isRecord(value)) {
    inner = Object.entries(value).flatMap(([condition, one]) =>
      CONDITIONS.has(condition) ? [one] : [],
    );
  }
  for (const one of inner) {
    const target = targetOf(one);
    if (target !== undefined) return target;
  }
  return undefined;
}

/** The subpaths of `exports`, each with its value; undefined when the package has no `exports`. */
function subpathsOf({ exports }: Manifest): [string, unknown][] | undefined {
  if (exports === undefined) return undefined;
  // A string or an object of conditions is the main entry alone.
  if (!isRecord(exports) || !Object.keys(exports).some((key) => key.startsWith('.'))) {
    return [['.', exports]];
  }
  return Object.entries(exports);
}

const isScript = (target: string): boolean => SCRIPT.test(target) && !TYPES.test(target);

/** Whether a key's module is the `index` of the folder the key names and takes from several files. */
function isIndex(source: PackageSource, key: string, target: string): boolean {
  const folder = key.slice(2);
  const parts = target.split('/');
  const file = parts.pop() ?? '';
  if (!file.startsWith('index.') || !`/${parts.join('/')}`.endsWith(`/${folder}`)) return false;
  const text = source.read(target) ?? '';
  const taken = text.matchAll(/\bfrom\s*['"](\.[^'"]+)['"]/g);
  return new Set(Array.from(taken, (match) => match[1])).size > 1;
}

/** The modules an application imports, the main entry first. */
export function vueModules(source: PackageSource): string[] {
  const manifest = manifestOf(source);
  const subpaths = subpathsOf(manifest);
  if (subpaths === undefined) return [source.name];
  const main = subpaths.some(([key]) => key === '.');
  // Each file once, under the first key that reaches it; the main entry's file is the main entry's.
  const taken = new Set([ownFile(subpaths, '.')]);
  let keys = subpaths.flatMap(([key, value]): [string, string][] => {
    const target = targetOf(value);
    if (key === '.' || key.includes('*') || target === undefined || !isScript(target)) return [];
    // A key that is a script's file is a finished build, with its own copies of the components.
    if ((main && SCRIPT.test(key)) || INTERNAL.test(key) || taken.has(target)) return [];
    taken.add(target);
    return [[key, target]];
  });
  if (main && keys.length > KEYS_MAX) {
    keys = keys.filter(([key, target]) => isIndex(source, key, target));
  }
  const others = keys.map(([key]) => `${source.name}/${key.slice(2)}`);
  return main ? [source.name, ...others] : others;
}

/**
 * The largest sheet an import reaches of those the fewest folders deep, as the whole is larger than
 * its parts and stands above them; one named for a sheet beside it with one more ending (`.min.css`,
 * `.rtl.css`) is another form of that sheet.
 */
function builtStyle(source: PackageSource): string[] {
  const manifest = manifestOf(source);
  const size = (path: string): number => source.read(path)?.length ?? 0;
  const depth = (path: string): number => path.split('/').length;
  const sheets = filesUnder(source, '').filter(
    (path) => SHEET.test(path) && importable(manifest, `./${path}`),
  );
  const [largest] = sheets
    .filter((path) => !FORM.test(path) || !sheets.includes(path.replace(FORM, '.css')))
    .sort((a, b) => depth(a) - depth(b) || size(b) - size(a));
  return largest === undefined ? [] : [`${source.name}/${largest}`];
}

/**
 * The packages whose sheets a package may be drawn in, by their names: those it leaves to the
 * application to install and, when it ships no sheet, those it brings itself.
 */
export function sheetPackages(source: PackageSource): string[] {
  const { peerDependencies, dependencies } = manifestOf(source);
  const named = [peerDependencies, ownStyles(source).length > 0 ? undefined : dependencies];
  return named.flatMap((one) => (isRecord(one) ? Object.keys(one) : []));
}

/**
 * The specifiers of the sheets an application imports: the one each of `others` (`sheetPackages`)
 * declares, as a package is drawn in the classes of the one it stands on, then the package's own.
 */
export const vueStyles = (source: PackageSource, others: PackageSource[]): string[] => [
  ...others.flatMap(rootStyles),
  ...ownStyles(source),
];

/**
 * The sheet or sheets a package names for the whole of itself, which an application imports: the
 * specifier of each by its file.
 */
export function namedSheets(source: PackageSource): Map<string, string> {
  const own = source.name.slice(source.name.lastIndexOf('/') + 1);
  const whole = new Set(['index', 'style', 'styles', 'main', own].map((name) => `${name}.css`));
  const isWhole = (path: string): boolean => whole.has(path.slice(path.lastIndexOf('/') + 1));
  const subpaths = subpathsOf(manifestOf(source));
  // Each sheet once, by the file it is.
  const found = new Map<string, string>();
  const take = (file: string, path: string): void => {
    if (!found.has(file)) found.set(file, `${source.name}/${path}`);
  };
  const sheets = (subpaths ?? []).flatMap(([key, value]): [string, string][] => {
    // A sheet's own key may give its file under the condition a bundler takes for styles.
    const styled = SHEET.test(key) && isRecord(value) ? value.style : undefined;
    const target = targetOf(styled ?? value);
    const named = key !== '.' && !key.includes('*');
    return named && target !== undefined && SHEET.test(target) ? [[key, target]] : [];
  });
  for (const [key, target] of sheets) {
    // A sheet's key below another sheet's key is a part of that sheet.
    if (sheets.some(([other]) => key.startsWith(`${other}/`))) continue;
    if (isWhole(key) || !ENDING.test(key)) take(target, key.slice(2));
  }
  // With `exports` an import reaches no file those leave out.
  if (subpaths === undefined) {
    for (const file of source.list('')) if (isWhole(file)) take(file, file);
  }
  return found;
}

/** The specifiers of the package's own sheet or sheets that an application imports. */
function ownStyles(source: PackageSource): string[] {
  const named = namedSheets(source);
  if (named.size > 0) return [...named.values()];
  // None named for the package: the sheet its manifest declares, else the one of its build.
  const declared = rootStyles(source);
  return declared.length > 0 ? declared : builtStyle(source);
}
