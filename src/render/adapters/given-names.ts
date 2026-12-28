// The names a project's build gives its files without an import, as the imports a person would have
// written: each file gets those it reads and does not declare, so only a file that reads a name
// needs the module behind it.

import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Loader, PluginBuild } from 'esbuild';
import type { GlobalNames } from '../../shared/index.ts';
import { escapeRegExp } from './missing-package.ts';
import { realPath } from './real-path.ts';

/** A name, or another word of a script. */
export const WORD = /[\w$]+/g;

/** What a free name becomes in a text that is only read. */
const MARK = '__kitvas_given_';
const MARKED = /__kitvas_given_([\w$]+)/g;

/**
 * `code` with an import of each of `values` it reads and does not declare, on its first line so that
 * every line keeps its place. esbuild's `define` touches free names only, so it tells them apart.
 */
export async function withImports(
  esbuild: PluginBuild['esbuild'],
  code: string,
  loader: Loader,
  values: GlobalNames['values'],
): Promise<string> {
  const words = new Set(code.match(WORD));
  const named = [...values.keys()].filter((name) => words.has(name));
  if (named.length === 0) return code;
  const define = Object.fromEntries(named.map((name) => [name, MARK + name]));
  let marked: string;
  try {
    const options = { loader, jsx: 'preserve', define, logLevel: 'silent' } as const;
    marked = (await esbuild.transform(code, options)).code;
  } catch {
    // A module that does not parse is the bundle's to report, at its place in the file.
    return code;
  }
  const read = new Set(Array.from(marked.matchAll(MARKED), (match) => match[1]));
  const imports = [...values]
    .filter(([name]) => read.has(name))
    .map(
      ([name, { from, exported }]) =>
        `import { ${exported} as ${name} } from ${JSON.stringify(from)}; `,
    );
  return imports.join('') + code;
}

/**
 * The project's own scripts, as the filter of a plugin. It names the folders, since esbuild asks the
 * plugin about each file that fits and a question costs time: none for packages and for a folder
 * that starts with a dot, where the kits are.
 */
export function ownScripts(project: string): RegExp {
  const folders = readdirSync(project, { withFileTypes: true })
    .filter((one) => one.isDirectory() && !/^(?:\.|node_modules$)/.test(one.name))
    .map((one) => escapeRegExp(one.name));
  // A project given in a short or a linked spelling has files in either one.
  const roots = [resolve(project), realPath(project)].map(escapeRegExp).join('|');
  return new RegExp(
    `^(?:${roots})[\\\\/](?:(?:${folders.join('|')})[\\\\/].*|[^\\\\/]*)\\.(?:m?[jt]s|[jt]sx)$`,
  );
}
