// Which modules of a source the type reader is asked about, and whether it is a React source at all.

import type { PackageSource } from '../../source.ts';

type Record_ = Record<string, unknown>;

const isRecord = (value: unknown): value is Record_ =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function manifestOf(source: PackageSource): Record_ | undefined {
  const text = source.read('package.json');
  if (text === undefined) return undefined;
  try {
    const manifest: unknown = JSON.parse(text);
    return isRecord(manifest) ? manifest : undefined;
  } catch {
    return undefined;
  }
}

function exportsOf(manifest: Record_): [string, unknown][] {
  return isRecord(manifest.exports) ? Object.entries(manifest.exports) : [];
}

const EXTENSION = /\.([A-Za-z0-9]+)$/;
const SCRIPTS = new Set(['js', 'mjs', 'cjs', 'jsx', 'ts', 'tsx', 'mts', 'cts']);

/** An export key that names a module: no pattern, and no file that is not a script. */
function isModuleKey(key: string): boolean {
  if (key === '.' || key.includes('*')) return false;
  const extension = EXTENSION.exec(key)?.[1];
  return extension === undefined || SCRIPTS.has(extension);
}

const hasTypes = (value: unknown): boolean => isRecord(value) && 'types' in value;

function npmModules(source: PackageSource): string[] | undefined {
  const manifest = manifestOf(source);
  if (manifest === undefined) return undefined;
  const needs = [manifest.dependencies, manifest.peerDependencies];
  if (!needs.some((group) => isRecord(group) && 'react' in group)) return undefined;
  const exports = exportsOf(manifest);
  const typed =
    typeof manifest.types === 'string' ||
    typeof manifest.typings === 'string' ||
    exports.some(([, value]) => hasTypes(value));
  // With no types the reader reads the code, from its ES module entry first: the import condition
  // of `exports` (the reader's resolution takes it), else `module`, else `main`.
  if (!typed) {
    const { module } = manifest;
    return manifest.exports === undefined && typeof module === 'string'
      ? [`${source.name}/${module.replace(/^\.\//, () => '')}`]
      : [source.name];
  }
  // A key that is another key's `require` target is that key's CommonJS build, never what the project loads.
  const isTwin = (key: string): boolean =>
    exports.some(
      ([other, value]) =>
        other !== key &&
        isRecord(value) &&
        typeof value.require === 'string' &&
        value.require.replace(/\.[A-Za-z0-9]+$/, () => '') === key,
    );
  const others = exports
    .filter(([key, value]) => isModuleKey(key) && hasTypes(value) && !isTwin(key))
    .map(([key]) => `${source.name}/${key.slice(2)}`);
  return [source.name, ...others];
}

/** Every file under a folder of the source, as a path relative to the source. */
export function filesUnder(source: PackageSource, folder: string): string[] {
  const found: string[] = [];
  for (const name of source.list(folder)) {
    const path = folder === '' ? name : `${folder}/${name}`;
    if (EXTENSION.test(name)) found.push(path);
    else if (name !== 'node_modules') found.push(...filesUnder(source, path));
  }
  return found;
}

const NOT_A_MODULE = ['.d.ts', '.test.', '.spec.', '.stories.'];

function repoModules(source: PackageSource): string[] | undefined {
  const modules = filesUnder(source, '')
    .filter((path) => /\.[jt]sx?$/.test(path) && !NOT_A_MODULE.some((part) => path.includes(part)))
    .map((path) => `${source.name}/${path}`)
    .sort();
  return modules.length > 0 ? modules : undefined;
}

/** The modules to read, main first; undefined when the source is not a React source. */
export function reactModules(source: PackageSource, kind: 'npm' | 'repo'): string[] | undefined {
  return kind === 'npm' ? npmModules(source) : repoModules(source);
}

/** An exports key that is the path or a pattern with `*` that covers it. */
function covers(key: string, path: string): boolean {
  if (!key.includes('*')) return key === path;
  const pattern = key
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, (char) => `\\${char}`));
  return new RegExp(`^${pattern.join('.*')}$`).test(path);
}

/** Whether an import can name the file `path` (`./…`) of the package of `manifest`: it has no exports, or a key of them covers it. */
export const importable = (manifest: Record<string, unknown>, path: string): boolean =>
  manifest.exports === undefined || exportsOf(manifest).some(([key]) => covers(key, path));

/**
 * The style sheet an import can name: the manifest's first root-level css key of exports, else its
 * top-level `style` css file when the package has no exports or an exports key covers it. One or none.
 */
export function rootStyles(source: PackageSource): string[] {
  const manifest = manifestOf(source);
  if (manifest === undefined) return [];
  const sheet = exportsOf(manifest).find(([key]) => /^\.\/[^/]+\.css$/.test(key));
  if (sheet !== undefined) return [`${source.name}/${sheet[0].slice(2)}`];
  const { style } = manifest;
  if (typeof style !== 'string' || !style.endsWith('.css')) return [];
  const path = `./${style.replace(/^\.\//, () => '')}`;
  return importable(manifest, path) ? [`${source.name}/${path.slice(2)}`] : [];
}
