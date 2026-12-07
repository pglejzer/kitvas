// Build files on the local disk.

import { createHash } from 'node:crypto';
import {
  copyFileSync,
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

function listFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/'))
    .sort();
}

export function createNodeBuildFs(): BuildFs {
  // A build's key reads every file of the kit and of kitvas's runtime, and they rarely change:
  // reading them all again for each edit's build is most of its wait on a disk that is scanned.
  const seen = new Map<string, Seen>();
  return {
    exists: (path) => existsSync(path),
    listFiles,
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
    syncDir(from, to) {
      const wanted = listFiles(from);
      for (const name of wanted) {
        const target = join(to, name);
        try {
          const bytes = readFileSync(join(from, name));
          if (existsSync(target) && readFileSync(target).equals(bytes)) continue;
          mkdirSync(dirname(target), { recursive: true });
          writeFileSync(target, bytes);
        } catch (error) {
          // A file another process removed since the listing is gone, as it is in the source.
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        }
      }
      const kept = new Set(wanted);
      for (const name of listFiles(to)) {
        if (!kept.has(name)) rmSync(join(to, name), { force: true });
      }
    },
    copyFile(from, to) {
      if (!existsSync(from)) return;
      mkdirSync(dirname(to), { recursive: true });
      copyFileSync(from, to);
    },
  };
}
