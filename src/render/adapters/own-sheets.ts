// The importer of a draft's sheets (ADR 0175): it finds the sheets of one folder and no other. With
// it Sass opens no file by itself; it asks here for every load, also one whose name is computed.

import { readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Importer, Syntax } from 'sass-embedded';
import { realPath } from './real-path.ts';

const SYNTAX: Record<string, Syntax> = { '.scss': 'scss', '.sass': 'indented', '.css': 'css' };

/** The files a load of `path` may mean, as Sass itself looks: extension, partial, index file. */
function candidates(path: string): string[] {
  const dir = dirname(path);
  const name = basename(path);
  if (SYNTAX[extname(name)] !== undefined) return [path, join(dir, `_${name}`)];
  return [name, `_${name}`, join(name, '_index'), join(name, 'index')].flatMap((file) =>
    Object.keys(SYNTAX).map((extension) => join(dir, `${file}${extension}`)),
  );
}

const isFile = (file: string): boolean =>
  statSync(file, { throwIfNoEntry: false })?.isFile() === true;

/** Finds only the sheets inside `own`; Sass reports any other load at its line. */
export function ownSheets(own: string): Importer<'async'> {
  const root = `${realPath(own)}${sep}`;
  return {
    canonicalize(url) {
      const path = url.startsWith('file:///') ? fileURLToPath(url) : undefined;
      // Before the disk is asked: a path outside may be a share of another machine.
      if (path === undefined || !path.startsWith(root)) return null;
      const found = candidates(path).find(
        (file) => isFile(file) && realPath(file).startsWith(root),
      );
      return found === undefined ? null : pathToFileURL(found);
    },
    load(url) {
      const file = fileURLToPath(url);
      return { contents: readFileSync(file, 'utf8'), syntax: SYNTAX[extname(file)] ?? 'scss' };
    },
  };
}
