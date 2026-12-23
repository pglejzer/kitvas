// One hash over everything a build depends on, shared by the draft build and the catalog build.

import { createHash } from 'node:crypto';
import { join } from 'node:path';
import type { BuildFs } from '../ports/build-fs.ts';

export type HashInput = {
  /** Bumped when the shape of the output changes. */
  format: number;
  kitHash: string;
  /** Folders whose every file counts, with its relative path. */
  dirs: string[];
  /** Single files: kitvas's runtime, the files a utility build read. A missing one counts as missing. */
  files: string[];
  /** Settings that change the output, such as the probed variables of a catalog. */
  settings?: unknown;
};

/** A path on another computer: Windows signs the person in there to answer anything about it. */
const onShare = (path: string): boolean => /^[\\/]{2}/.test(path);

/** Whether the files a stamp lists may be read for its key. A stamp may come with a cloned project, so one of a project on this computer names no file of another. */
export const mayRead = (files: readonly string[], folder: string): boolean =>
  onShare(folder) || !files.some(onShare);

export function sourceHash(fs: BuildFs, input: HashInput): string {
  const hash = createHash('sha256').update(
    JSON.stringify([input.format, input.kitHash, input.settings ?? null]),
  );
  for (const [index, dir] of input.dirs.entries()) {
    hash.update(`\0dir ${index}\0`);
    for (const relPath of fs.listFiles(dir)) {
      hash.update(relPath).update(fs.digest(join(dir, relPath)) ?? '\0missing');
    }
  }
  for (const file of input.files) {
    hash.update(`\0file ${file}\0`);
    hash.update(fs.digest(file) ?? '\0missing');
  }
  return hash.digest('hex');
}
