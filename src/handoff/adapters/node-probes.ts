// Finds a program on the PATH and asks it for its version (ADR 0097). On Windows a program is looked
// for with PATHEXT, and a `.cmd` or `.bat` runs through `cmd.exe` (Node cannot start one directly);
// everything else runs with no shell.

import { type ChildProcessByStdio, spawn } from 'node:child_process';
import { accessSync, constants, statSync } from 'node:fs';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import type { Probes } from '../ports/probes.ts';

const OUTPUT_MAX = 4096;
const TIME_LIMIT_MS = 5000;
const DEFAULT_PATHEXT = '.COM;.EXE;.BAT;.CMD';

const isFile = (path: string): boolean => {
  try {
    return statSync(path).isFile();
  } catch {
    return false;
  }
};

const canRun = (path: string): boolean => {
  if (!isFile(path)) return false;
  try {
    accessSync(path, constants.X_OK);
    return true;
  } catch {
    return false;
  }
};

export function createNodeProbes(
  env: Record<string, string | undefined> = process.env,
  platform: string = process.platform,
): Probes {
  const windows = platform === 'win32';
  const folders = (env.PATH ?? env.Path ?? '')
    .split(windows ? ';' : ':')
    .map((folder) => folder.trim().replace(/^"(.*)"$/, '$1'))
    .filter((folder) => folder !== '');
  const extensions = (env.PATHEXT ? env.PATHEXT : DEFAULT_PATHEXT)
    .split(';')
    .filter((extension) => extension !== '')
    .map((extension) => extension.toLowerCase());

  /** The names to try in one folder: with an extension of PATHEXT as it is, else with each one. */
  const namesOf = (command: string): string[] => {
    if (!windows) return [command];
    const lower = command.toLowerCase();
    if (extensions.some((extension) => lower.endsWith(extension))) return [command];
    return extensions.map((extension) => command + extension);
  };

  return {
    find(command) {
      if (command === '' || /[\\/:]/.test(command)) return undefined;
      for (const folder of folders) {
        for (const name of namesOf(command)) {
          const path = join(folder, name);
          if (windows ? isFile(path) : canRun(path)) return path;
        }
      }
      return undefined;
    },
    run(path, args) {
      return new Promise((resolve) => {
        const viaCmd = windows && /\.(?:cmd|bat)$/i.test(path);
        const options = {
          shell: false,
          windowsHide: true,
          stdio: ['ignore', 'pipe', 'pipe'] as ['ignore', 'pipe', 'pipe'],
        };
        let child: ChildProcessByStdio<null, Readable, Readable>;
        try {
          child = viaCmd
            ? spawn(env.ComSpec ?? 'cmd.exe', ['/d', '/s', '/c', `""${path}" ${args.join(' ')}"`], {
                ...options,
                windowsVerbatimArguments: true,
              })
            : spawn(path, [...args], options);
        } catch {
          resolve({ code: null, output: '' });
          return;
        }
        let output = '';
        let done = false;
        const finish = (code: number | null): void => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          resolve({ code, output: output.slice(0, OUTPUT_MAX) });
        };
        const timer = setTimeout(() => {
          child.kill();
          finish(null);
        }, TIME_LIMIT_MS);
        const take = (chunk: Buffer): void => {
          if (output.length < OUTPUT_MAX) output += chunk.toString();
        };
        child.stdout.on('data', take);
        child.stderr.on('data', take);
        child.on('error', () => finish(null));
        child.on('close', (code) => finish(code));
      });
    },
  };
}
