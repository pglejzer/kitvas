// Where the tunnel's program lies on this machine.

import { realpathSync, statSync } from 'node:fs';
import { delimiter, isAbsolute, join } from 'node:path';
import { pathInside } from '../../../shared/index.ts';

export type FindInput = {
  env: NodeJS.ProcessEnv;
  platform: NodeJS.Platform;
  /** The project's folder: a program inside it is the project's, and is never run. */
  project: string;
};

/** The real path of `file`, or `undefined` when no such file can be read. */
function realFile(file: string): string | undefined {
  try {
    return statSync(file).isFile() ? realpathSync.native(file) : undefined;
  } catch {
    return undefined;
  }
}

export function findProgram({ env, platform, project }: FindInput): string | undefined {
  const windows = platform === 'win32';
  // By system: on Windows anybody may make `C:\usr\bin`.
  const usual = windows
    ? [env['ProgramFiles(x86)'], env.ProgramFiles].flatMap((dir) =>
        dir === undefined ? [] : [join(dir, 'cloudflared')],
      )
    : ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin'];
  const name = windows ? 'cloudflared.exe' : 'cloudflared';
  const inside = realpathSync.native(project);
  for (const folder of [...(env.PATH ?? '').split(delimiter).filter(isAbsolute), ...usual]) {
    const file = realFile(join(folder, name));
    if (file !== undefined && pathInside(inside, file) === undefined) return file;
  }
  return undefined;
}
