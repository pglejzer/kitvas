// The bytes of the build files the studio's own builds just wrote. The first open of a freshly
// written file waits for the virus scanner on Windows, on the studio's only thread; the builder
// holds those very bytes, so the frame handler gets them from here.

import { realpathSync, statSync } from 'node:fs';

/** The files the prototype page loads that a build writes: `build/js/*.js` and `build/css/*.css`. */
const BUILD_FILE = /[\\/]build[\\/](?:js[\\/][^\\/]+\.js|css[\\/][^\\/]+\.css)$/;

const KEPT = 16;

export type BuildMemory = {
  /** Keeps the bytes just written to `file`, when it is a build file; the oldest of 16 goes. */
  remember(file: string, text: string): void;
  /** The kept bytes, only while the file still has the size and time it had after the write. */
  read(file: string): Buffer | undefined;
};

type Kept = { bytes: Buffer; size: number; mtimeMs: number };

/** `fs` whose `writeText` also hands what it writes to `memory`; everything else is `fs`'s own. */
export function keepBuildFiles<Fs extends { writeText(file: string, text: string): void }>(
  fs: Fs,
  memory: BuildMemory,
): Fs {
  return {
    ...fs,
    writeText(file, text) {
      fs.writeText(file, text);
      memory.remember(file, text);
    },
  };
}

export function createBuildMemory(): BuildMemory {
  // A Map keeps the order of insertion: the first key is the oldest.
  const kept = new Map<string, Kept>();
  return {
    remember(file, text) {
      if (!BUILD_FILE.test(file)) return;
      try {
        const { size, mtimeMs } = statSync(file);
        // The handler looks files up by their real path.
        const key = realpathSync.native(file);
        kept.delete(key);
        kept.set(key, { bytes: Buffer.from(text), size, mtimeMs });
        const oldest = kept.keys().next().value;
        if (kept.size > KEPT && oldest !== undefined) kept.delete(oldest);
      } catch {
        // A file that cannot be read back is not kept: the handler reads the disk.
      }
    },
    read(file) {
      const known = kept.get(file);
      if (known === undefined) return undefined;
      try {
        const { size, mtimeMs } = statSync(file);
        if (size === known.size && mtimeMs === known.mtimeMs) return known.bytes;
      } catch {
        // gone: fall through
      }
      kept.delete(file);
      return undefined;
    },
  };
}
