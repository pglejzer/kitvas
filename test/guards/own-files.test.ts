// A cloned project may hold a link in `.kitvas/`: every file of `src/` that writes asks `ownPath` first.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { PLUGIN_ROOT } from '../../src/shared/env/paths.ts';
import { listFiles } from '../helpers/architecture.ts';

/** The functions of `node:fs` and `node:fs/promises` that change the disk. */
const WRITERS =
  /\b(?:(?:writeFile|appendFile|mkdir|rm|rmdir|unlink|cp|copyFile|rename|open)Sync|createWriteStream|writeFile|appendFile|mkdir|rm|unlink|cp|copyFile|rename)\b/;
const FS_IMPORT = /^import\s+([^'";]*?)\s+from\s+'node:fs(?:\/promises)?';/gm;

/** The files that write without `ownPath`, and where each writes instead. */
const ELSEWHERE: Record<string, string> = {
  'src/checks/adapters/scan/playwright-scan.ts': "a kit's folder, the project's own code",
  'src/doctor/adapters/node-machine.ts': 'its own probe files',
  'src/drafts/adapters/fs-draft-store.ts': 'checks from the drafts folder it was given',
  'src/edit/adapters/image-files.ts': 'checks from the drafts folder it was given',
  'src/kit/adapters/additions-folder.ts': "a kit's folder, the project's own code",
  'src/kit/adapters/folder-writer.ts': "a kit's folder, the project's own code",
  'src/shared/deps/deps-install.ts': 'the data folder',
  'src/shared/settings/config.ts': "the person's own ~/.kitvas/",
  'src/studio/run/ports-file.ts': 'the data folder',
  'src/studio/run/processes.ts': 'the data folder',
  'src/studio/run/secret-file.ts': 'the data folder',
  'src/studio/run/state-file.ts': 'the data folder',
  'src/studio/share/comments/file.ts': 'the data folder',
  'src/studio/share/tunnel/open.ts': 'the data folder',
};

test('a file of src/ that writes to the disk asks ownPath, or is listed with where it writes', () => {
  const unasked = listFiles(PLUGIN_ROOT, 'src').filter((path) => {
    if (!path.endsWith('.ts')) return false;
    const text = readFileSync(join(PLUGIN_ROOT, path), 'utf8');
    const writes = [...text.matchAll(FS_IMPORT)].some((match) => WRITERS.test(match[1] ?? ''));
    return writes && !/\bownPath\b/.test(text);
  });
  assert.deepEqual(unasked, Object.keys(ELSEWHERE).sort());
});
