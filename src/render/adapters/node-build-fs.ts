// Build files on the local disk.

import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { ownPath } from '../../shared/index.ts';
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

const isLink = (path: string): boolean => lstatSync(path).isSymbolicLink();

function linkIn(dir: string): string | undefined {
  if (isLink(dir)) return dir;
  return (
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isSymbolicLink())
      .map((entry) => join(entry.parentPath, entry.name))
      // A listing on Windows also calls a cloud drive's file a link.
      .find(isLink)
  );
}

export function createNodeBuildFs(): BuildFs {
  // A build's key reads every file of the kit and of kitvas's runtime, and they rarely change:
  // reading them all again for each edit's build is most of its wait on a disk that is scanned.
  const seen = new Map<string, Seen>();
  return {
    exists: (path) => existsSync(path),
    listFiles,
    linkIn,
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
      mkdirSync(dirname(ownPath(file)), { recursive: true });
      writeFileSync(file, text);
    },
    remove(path) {
      rmSync(ownPath(path), { recursive: true, force: true });
    },
    syncDir(from, to) {
      // Before the listings, so nothing of a linked folder is listed.
      ownPath(to);
      const wanted = listFiles(from);
      for (const name of wanted) {
        const target = join(to, name);
        try {
          const bytes = readFileSync(join(from, name));
          if (existsSync(target) && readFileSync(target).equals(bytes)) continue;
          mkdirSync(dirname(ownPath(target)), { recursive: true });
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
      mkdirSync(dirname(ownPath(to)), { recursive: true });
      copyFileSync(from, to);
    },
  };
}
