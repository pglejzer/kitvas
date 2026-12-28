// Installs the plugin's npm packages into the data folder. Node builtins only: this runs before any package exists.

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { depsDir, lockHash, userDir } from '../env/paths.ts';
import { renameWithRetry, sleepSync } from '../files/rename-retry.ts';

export type Runner = (command: string, args: string[], cwd: string) => number;

const MANIFESTS = ['package.json', 'package-lock.json'];

/**
 * How long the packages of a newer version lie beside older ones before the older go. No process
 * says which packages it uses, and a studio loads some of them only when they are asked for; one
 * nobody uses has stopped by itself long before.
 */
const KEEP_OLD_MS = 30 * 24 * 60 * 60_000;

export function depsAreFresh(root: string, dataDir: string): boolean {
  return existsSync(join(root, 'node_modules')) || existsSync(depsDir(dataDir, lockHash(root)));
}

/** npm as `node npm-cli.js` when it ships beside node, so no shell is needed on Windows. */
export function npmInvocation(
  execPath: string,
  exists: (path: string) => boolean,
): [string, string[]] {
  const dir = dirname(execPath);
  const candidates = [
    join(dir, 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(dir, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ];
  const cli = candidates.find(exists);
  return cli ? [execPath, [cli]] : ['npm', []];
}

/** Deletes what nobody uses. A folder that stays is never taken for packages, and goes later. */
function remove(dir: string): void {
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // A virus scanner holds a file of it.
  }
}

/**
 * Deletes a folder of packages whole or not at all. Windows stops a delete half way at a program
 * that runs, but does not start a move of the folder around it.
 */
function takeAway(dir: string, aside: string): boolean {
  try {
    renameSync(dir, aside);
  } catch {
    return false;
  }
  remove(aside);
  return true;
}

/** Deletes every folder of packages older than one that has been there for `KEEP_OLD_MS`. */
function dropOld(dataDir: string): void {
  const deps = join(dataDir, 'deps');
  const sets = readdirSync(deps).map((name) => ({
    name,
    made: statSync(join(deps, name), { throwIfNoEntry: false })?.mtimeMs ?? 0,
  }));
  // A name with a dot is an install that did not end.
  const settled = sets
    .filter(({ name, made }) => !name.includes('.') && made < Date.now() - KEEP_OLD_MS)
    .reduce((newest, { made }) => Math.max(newest, made), 0);
  if (settled === 0) return;
  for (const { name, made } of sets) {
    if (made < settled) takeAway(join(deps, name), join(deps, `${name}.${process.pid}`));
  }
  // Up to 1.8.0 the packages lay in the data folder itself, beside a stamp with the lockfile's hash.
  if (takeAway(join(dataDir, 'node_modules'), join(deps, `old.${process.pid}`))) {
    for (const name of [...MANIFESTS, 'package-lock.sha256']) remove(join(dataDir, name));
  }
}

/**
 * Installs into a folder of its own and moves it into place whole. So a studio of an older version
 * keeps its packages, and two installs at once never write into one folder.
 */
export function installDeps(root: string, dataDir: string, run: Runner): boolean {
  const place = depsDir(dataDir, lockHash(root));
  mkdirSync(dirname(place), { recursive: true });
  const own = mkdtempSync(`${place}.`);
  for (const name of MANIFESTS) copyFileSync(join(root, name), join(own, name));
  const [command, prefix] = npmInvocation(process.execPath, existsSync);
  const args = [...prefix, 'ci', '--ignore-scripts', '--omit=dev', '--no-audit', '--no-fund'];
  if (run(command, args, own) === 0) {
    try {
      renameWithRetry(own, place, { rename: renameSync, wait: sleepSync });
      dropOld(dataDir);
    } catch {
      // Another process was first, and its packages are those of the same lockfile.
    }
  }
  remove(own);
  return existsSync(place);
}

export type EnsureInput = {
  root: string;
  dataDir: string;
  home: string;
  run: Runner;
  log: (text: string) => void;
  installing: string;
  /**
   * Write `dataDir` into `~/.kitvas/data-dir` for later CLI runs. Only the session hook does: it
   * alone knows the plugin's data folder. A CLI run must not, or a one-off `KITVAS_DATA_DIR`
   * would move every later run to that folder.
   */
  remember: boolean;
};

export function ensureDeps(input: EnsureInput): boolean {
  const { root, dataDir, home, run, log, installing } = input;
  if (input.remember) {
    mkdirSync(userDir(home), { recursive: true });
    writeFileSync(join(userDir(home), 'data-dir'), `${dataDir}\n`);
  }
  if (depsAreFresh(root, dataDir)) return true;
  log(installing);
  return installDeps(root, dataDir, run);
}
