import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const made: string[] = [];

/** A new temporary folder; it is removed when the process that made it ends. */
export function tempDir(prefix = 'kitvas-'): string {
  if (made.length === 0) {
    process.on('exit', () => {
      for (const dir of made) {
        try {
          rmSync(dir, { recursive: true, force: true });
        } catch {
          // On Windows a folder held by a running child cannot go; a throw here would fail the file.
        }
      }
    });
  }
  const dir = mkdtempSync(join(tmpdir(), prefix));
  made.push(dir);
  return dir;
}
