// The packages the carry reads (`carry.ts`): each one's modules by file and its entry points, the
// modules that hand the framework their declarations, and what a specifier of a module names.

import type { PackageSource } from '../../../source.ts';
import { dependenciesOf, entriesOf, modulesOf } from '../package/entries.ts';

/** `needs`: the packages its manifest's `dependencies` name. */
type Pack = {
  name: string;
  files: Map<string, string>;
  entries: Map<string, string>;
  needs: string[];
};

/** The package a specifier of one names: `@scope/name` or `name`, before any path in it. */
export function packageNamed(spec: string): string {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : (parts[0] ?? spec);
}

/** A package's modules by file, and the module of each entry point by its name. */
export function packOf(source: PackageSource): Pack {
  const files = new Map(modulesOf(source).map(({ file, text }) => [file, text] as const));
  const entries = new Map([...entriesOf(source)].map(([file, entry]) => [entry, file] as const));
  // A package whose manifest names no entry point is its own one: its first module.
  const first = [...files.keys()].find((file) => !file.startsWith('fesm2022/_'));
  if (entries.size === 0 && first !== undefined) entries.set(source.name, first);
  return { name: source.name, files, entries, needs: dependenciesOf(source) };
}

/** A module of the packs, by the index of its pack and its file. */
export const keyOf = (pack: number, file: string): string => `${pack}:${file}`;

/**
 * The specifiers of the framework (the module the declarations of the package hand themselves),
 * and the modules, by key, that import it so, as a build writes each module that declares one.
 */
export function coreOf(packs: Pack[]): { specs: Set<string>; modules: Set<string> } {
  const specs = new Set<string>();
  const modules = new Set<string>();
  packs.forEach(({ files }, pack) => {
    for (const [file, text] of files)
      for (const [, local, from = ''] of text.matchAll(
        /import \* as ([\w$]+) from ['"]([^'"]+)['"]/g,
      ))
        if (text.includes(`ngImport: ${local}`)) {
          specs.add(from);
          modules.add(keyOf(pack, file));
        }
  });
  return { specs, modules };
}

/**
 * Whether `spec` is another module of the framework: one in the scope of a `core` specifier no pack
 * holds, or, read beside a module of the framework's own pack, the module `at` of that pack.
 */
export function ofFramework(
  core: ReadonlySet<string>,
  spec: string,
  packs: Pack[],
  at: string | undefined,
): boolean {
  if (at !== undefined) {
    const own = packs[Number.parseInt(at, 10)];
    return spec.startsWith('.') && [...core].some((one) => own?.entries.has(one));
  }
  const scope = /^@[^/]+\//.exec(spec)?.[0];
  return scope !== undefined && [...core].some((one) => one.startsWith(scope));
}

/** The path `spec` names from the module `file`, both paths of one package. */
export function joined(file: string, spec: string): string {
  const parts = file.split('/').slice(0, -1);
  for (const part of spec.split('/'))
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  return parts.join('/');
}
