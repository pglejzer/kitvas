import assert from 'node:assert/strict';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createNodeHandoffFiles } from '../../../src/handoff/adapters/node-handoff-files.ts';
import { putAside } from '../../../src/handoff/index.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { tempDir } from '../../helpers/tmp.ts';

test('a starter file that cannot be read stops putting aside before anything moves', () => {
  const folder = join(tempDir(), 'new site');
  mkdirSync(join(folder, '.git'), { recursive: true });
  writeFileSync(join(folder, '.git', 'HEAD'), 'ref: refs/heads/main\n');
  writeFileSync(join(folder, 'README.md'), 'x');
  writeFileSync(join(folder, 'LICENSE'), 'x');
  const asideDir = join(tempDir(), 'aside');
  const real = createNodeHandoffFiles();
  const deps = {
    files: {
      ...real,
      readBytes: (path: string) => (path.endsWith('LICENSE') ? undefined : real.readBytes(path)),
    },
    project: createProjectFiles(folder),
  };
  assert.throws(() => putAside(deps, folder, asideDir), { code: 'HANDOFF_INVALID' });
  assert.ok(existsSync(join(folder, 'README.md')));
  assert.ok(existsSync(join(folder, 'LICENSE')));
  assert.equal(existsSync(join(asideDir, 'aside.json')), false);
});
