// The type checker: tsc of the `typescript` package, run as a child process of Node.

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import {
  ASSETS,
  type DeclaredResolve,
  KitvasError,
  nodeModulesFrom,
  ownPath,
  type ProjectResolve,
  pathInside,
  reactTypesDir,
  readProjectResolve,
  resolveDep,
  typesConfig,
  vuePaths,
} from '../../shared/index.ts';
import { parseTscOutput } from '../domain/code/tsc.ts';
import type { TypeChecker } from '../ports/type-checker.ts';

/** A guard against a tsc that hangs, never against a big kit: a large probe takes over a minute. */
const TIMEOUT_MS = 10 * 60_000;

const slashes = (path: string): string => path.split(sep).join('/');

/**
 * One spelling of every path: Windows may give a temp folder in its short form. A missing file
 * keeps its path, so tsc reports it in the draft instead of the check failing here.
 */
const real = (path: string): string => (existsSync(path) ? realpathSync.native(path) : path);

function run(args: string[], cwd: string): Promise<{ code: number | null; output: string }> {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, args, { cwd, shell: false, windowsHide: true });
    let output = '';
    child.stdout.on('data', (chunk: unknown) => {
      output += String(chunk);
    });
    child.stderr.on('data', (chunk: unknown) => {
      output += String(chunk);
    });
    const timer = setTimeout(() => child.kill(), TIMEOUT_MS);
    child.on('error', (cause) => {
      clearTimeout(timer);
      fail(cause);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      done({ code, output });
    });
  });
}

/**
 * How the project finds its files. For a check in a folder outside the project, whose own search
 * never meets the project's node_modules, its installed packages are a last place `*` leads to.
 */
function projectOf(
  home: string,
  cwd: string,
  resolve: DeclaredResolve | undefined,
): ProjectResolve {
  const found = readProjectResolve(home, resolve);
  const paths = { ...found.paths, ...vuePaths(home) };
  if (pathInside(home, cwd) === undefined) {
    const packages = nodeModulesFrom(home)
      .map(slashes)
      .flatMap((dir) => [`${dir}/*`, `${dir}/@types/*`]);
    paths['*'] = [...(paths['*'] ?? []), ...packages];
  }
  return { ...found, paths };
}

export function createTscChecker({ roots }: { roots: string[] }): TypeChecker {
  return {
    async check({ workingDir, entry, kitEntry, project, resolve }) {
      // `lib/tsc.js` is what `bin/tsc` imports. Neither is in the package's exports, so it is found next to
      // package.json. A sandbox that hides `node_modules/.bin/tsc` hides `bin/tsc`, its target, too.
      const tsc = join(dirname(resolveDep('typescript/package.json', roots)), 'lib', 'tsc.js');
      const cwd = realpathSync.native(workingDir);
      const config = join(cwd, 'build', 'json', 'tsconfig.json');
      // The path as it was given: the resolved one no longer shows a link.
      ownPath(join(workingDir, 'build', 'json', 'tsconfig.json'));
      mkdirSync(dirname(config), { recursive: true });
      const home = project === undefined ? undefined : real(project);
      const settings = typesConfig({
        entry: slashes(join(cwd, relative(workingDir, entry))),
        kitEntry: slashes(real(kitEntry)),
        reactTypes: slashes(real(reactTypesDir(roots, home))),
        assets: slashes(real(ASSETS)),
        // A built-in kit has no project, so nothing of one is merged.
        project: home === undefined ? undefined : projectOf(home, cwd, resolve),
      });
      writeFileSync(config, `${JSON.stringify(settings, null, 2)}\n`);

      const { code, output } = await run([tsc, '-p', config, '--pretty', 'false'], cwd);
      const messages = parseTscOutput(output);
      if (code !== 0 && messages.length === 0) {
        // No code: the timer stopped it.
        const detail =
          code === null
            ? `tsc ran past ${TIMEOUT_MS / 60_000} minutes and was stopped`
            : output.trim() || `tsc exited with ${code}`;
        throw new KitvasError('INTERNAL', { detail });
      }
      return messages;
    },
  };
}
