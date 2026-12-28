// Where kitvas keeps things: the plugin folder, the user folder, a project's workspace, the data folder.

import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KitvasError } from '../errors/errors.ts';

export const PLUGIN_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

export const userDir = (home: string): string => join(home, '.kitvas');
export const workspaceDir = (cwd: string): string => join(cwd, '.kitvas');
/** Where a project keeps the kits it learned: `.kitvas/kits`. */
export const projectKitsDir = (cwd: string): string => join(workspaceDir(cwd), 'kits');
/** Where a project keeps the built examples of one kit: `.kitvas/cache/catalog/<kit id>`. */
export const catalogDir = (cwd: string, kitId: string): string =>
  join(workspaceDir(cwd), 'cache', 'catalog', kitId);
/** Where an installed package is bundled for a reference run: `.kitvas/cache/reference`. */
export const referenceDir = (cwd: string): string => join(workspaceDir(cwd), 'cache', 'reference');
/** Where the type reader writes its tsconfig and probe: `.kitvas/cache/types`. */
export const typesDir = (cwd: string): string => join(workspaceDir(cwd), 'cache', 'types');
/** Where a new project's starter files wait while its generator runs: `.kitvas/cache/handoff-aside`. */
export const handoffAsideDir = (cwd: string): string =>
  join(workspaceDir(cwd), 'cache', 'handoff-aside');

export type DataDirInput = { flag?: string | undefined; env?: string | undefined; home: string };

/** The folder that survives plugin updates: flag, then environment, then the pointer the hook wrote, then a default. */
export function resolveDataDir({ flag, env, home }: DataDirInput): string {
  if (flag) return resolve(flag);
  if (env) return resolve(env);
  const pointer = join(userDir(home), 'data-dir');
  if (existsSync(pointer)) {
    const saved = readFileSync(pointer, 'utf8').trim();
    if (saved) return saved;
  }
  return join(userDir(home), 'data');
}

/** Names the packages of a version. Short, because paths on Windows are. */
export function lockHash(root: string): string {
  return createHash('sha256')
    .update(readFileSync(join(root, 'package-lock.json')))
    .digest('hex')
    .slice(0, 16);
}

/** The folder of the packages of the lockfile with this hash. It is there only once they are whole. */
export const depsDir = (dataDir: string, hash: string): string => join(dataDir, 'deps', hash);

/** Two absolute folders are one, in the letter case the system reads them in. */
export const sameFolder = (a: string, b: string): boolean =>
  process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;

/**
 * `path` from `folder`, with forward slashes ('' for the folder itself); undefined when it lies
 * outside. Both are read as written: a caller that may hold a link or a short name settles it first.
 */
export function pathInside(folder: string, path: string): string | undefined {
  const rel = relative(folder, path).replaceAll('\\', '/');
  return rel === '..' || rel.startsWith('../') || isAbsolute(rel) ? undefined : rel;
}

/**
 * The first part of `path` below `folder` that is a link (a symbolic link or a junction, as a cloned
 * repository or an unpacked archive may hold); undefined when there is none. A part that is not
 * there is no link. `path` lies inside `folder`.
 */
export function linkOnTheWay(folder: string, path: string): string | undefined {
  let at = folder;
  for (const part of relative(folder, path).split(sep)) {
    at = join(at, part);
    if (lstatSync(at, { throwIfNoEntry: false })?.isSymbolicLink()) return at;
  }
  return undefined;
}

/** The folder a path in a project's `.kitvas/` is checked from: `.kitvas/` itself, or its first folder for a path below one. */
const KEPT = /^.*[\\/]\.kitvas(?![\\/](?:kits|additions)(?:[\\/]|$))(?:[\\/][^\\/]+(?=[\\/]))?/;

/**
 * `path` as it was given, refused when a part of it inside a project's `.kitvas/` is a link: a
 * cloned repository may hold a link that leads to the person's other files. The first folders
 * (`drafts`, `cache`, `trash`) may be links of the person's own, and a kit is the project's own
 * code.
 */
export function ownPath(path: string): string {
  const folder = KEPT.exec(path)?.[0];
  const link = folder === undefined ? undefined : linkOnTheWay(folder, path);
  if (link !== undefined) throw new KitvasError('WORKSPACE_LINK', { path: link });
  return path;
}

/** A folder as the file system knows it, links and letter case settled; undefined when it is not there. */
function realFolder(path: string): string | undefined {
  try {
    const real = realpathSync.native(resolve(path));
    return process.platform === 'win32' ? real.toLowerCase() : real;
  } catch {
    return undefined;
  }
}

/**
 * The data folder Claude Code gives this plugin's hook in `CLAUDE_PLUGIN_DATA`. It counts only when
 * `CLAUDE_PLUGIN_ROOT` in the same environment is this plugin's own folder, because a shell can hold the pair of
 * another plugin. The hook gets the folder this way, not as an argument: the plugin directory refuses a hook
 * command that names a variable other than `CLAUDE_PLUGIN_ROOT` (ADR 0071).
 */
export function hookDataDir(
  env: Readonly<Record<string, string | undefined>>,
  root: string,
): string | undefined {
  const { CLAUDE_PLUGIN_DATA: data, CLAUDE_PLUGIN_ROOT: own } = env;
  if (!data || !own) return undefined;
  const ownReal = realFolder(own);
  return ownReal !== undefined && ownReal === realFolder(root) ? data : undefined;
}
