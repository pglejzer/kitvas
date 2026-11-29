// Build files on the local disk.

import { createHash } from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import type { BuildFs } from '../ports/build-fs.ts';

/** A file as it stood when its digest was taken: the same one again needs no read. */
type Seen = { size: number; mtimeMs: number; ino: number; digest: string };

export function createNodeBuildFs(): BuildFs {
  // A build's key reads every file of the kit and of kitvas's runtime, and they rarely change:
  // reading them all again for each edit's build is most of its wait on a disk that is scanned.
  const seen = new Map<string, Seen>();
  return {
    exists: (path) => existsSync(path),
    listFiles(dir) {
      if (!existsSync(dir)) return [];
      return readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
        .sort();
    },
    readBytes: (file) => readFileSync(file),
    digest(file) {
      const stat = statSync(file, { throwIfNoEntry: false });
      if (stat === undefined || !stat.isFile()) return null;
      const known = seen.get(file);
      if (known?.size === stat.size && known.mtimeMs === stat.mtimeMs && known.ino === stat.ino) {
        return known.digest;
      }
      const digest = createHash('sha256').update(readFileSync(file)).digest('hex');
      seen.set(file, { size: stat.size, mtimeMs: stat.mtimeMs, ino: stat.ino, digest });
      return digest;
    },
    readText: (file) => (existsSync(file) ? readFileSync(file, 'utf8') : undefined),
    writeText(file, text) {
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, text);
    },
    remove(path) {
      rmSync(path, { recursive: true, force: true });
    },
    copyDir(from, to) {
      if (existsSync(from)) cpSync(from, to, { recursive: true });
    },
    copyFile(from, to) {
      if (!existsSync(from)) return;
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(from, to);
    },
  };
}
