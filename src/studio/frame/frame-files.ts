// Files of a built version that the prototype origin serves: those of the served folders with a
// served type, nothing else.

import { existsSync, lstatSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { extname, join, sep } from 'node:path';
import { PREVIEWS_DIR } from '../../checks/index.ts';
import { CONTENT_TYPES, ownPath } from '../../shared/index.ts';

/**
 * Folders of `build/` that a prototype page loads from, and `shots`, which holds the full check's
 * PNG screenshots (the editor's Versions list shows them as thumbnails, plan 18f) and the start
 * page's WebP picture, below the same key.
 */
export const FRAME_DIRS = ['html', 'js', 'css', 'img', 'shots'] as const;

/** What one kind of address may serve: folders below its root, and the file types. */
export type Served = { dirs: readonly string[]; types: Record<string, string> };

const BUILD: Served = { dirs: FRAME_DIRS, types: CONTENT_TYPES };

/**
 * The Insert pane's previews of a kit (ADR 0075): the folder `kit previews` writes beside `build/`,
 * served from the kit's catalog folder; PNG files only.
 */
export const SERVED_PREVIEWS: Served = { dirs: [PREVIEWS_DIR], types: { '.png': 'image/png' } };

function walk(
  dir: string,
  prefix: string,
  types: Record<string, string>,
  found: Map<string, string>,
): void {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    // lstat: a symbolic link is neither a folder nor a file here, so it is never followed.
    const stat = lstatSync(full);
    const rel = `${prefix}/${name}`;
    if (stat.isDirectory()) walk(full, rel, types, found);
    else if (stat.isFile() && Object.hasOwn(types, extname(name).toLowerCase())) {
      found.set(rel, full);
    }
  }
}

/** Every servable file below `buildDir`, keyed by its path there: `css/index.css`. */
export function frameFileMap(buildDir: string, served: Served = BUILD): Map<string, string> {
  const found = new Map<string, string>();
  for (const dir of served.dirs) {
    const full = join(buildDir, dir);
    if (existsSync(full)) walk(full, dir, served.types, found);
  }
  return found;
}

/**
 * The file for `relPath` when `frameFileMap` would list it, asked of that one file only: a page asks
 * for each of its files. `served` names the folders and types of the address: a built version's or
 * catalog's `build/` by default, or a kit's previews with `SERVED_PREVIEWS` over its catalog folder.
 * Throws `WORKSPACE_LINK` when a link in the project's `.kitvas/` leads to the file: the folder
 * itself may be that link.
 */
export function frameFile(
  buildDir: string,
  relPath: string,
  served: Served = BUILD,
): { file: string; type: string } | undefined {
  const parts = relPath.split('/');
  const type = served.types[extname(relPath).toLowerCase()];
  // A backslash is a separator on Windows only, and no path of the map has one.
  if (!type || !served.dirs.includes(parts[0] ?? '') || relPath.includes('\\')) return undefined;
  let file: string;
  try {
    file = [realpathSync.native(buildDir), ...parts].join(sep);
    // The file system's own name of the path is the path asked for only when no part of it is a
    // link or a junction, `..`, `.`, empty, a short name or another letter case, and none ends in a
    // dot, a space or `::$DATA`, which Windows would settle.
    if (realpathSync.native(file) !== file || !statSync(file).isFile()) return undefined;
  } catch {
    // Not there, or no path at all.
    return undefined;
  }
  ownPath(join(buildDir, ...parts));
  return { file, type };
}
