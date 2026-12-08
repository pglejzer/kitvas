import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

test('a folder made by tempDir is gone once the process that made it ends, with what was written in it', () => {
  const helper = pathToFileURL(join(import.meta.dirname, 'tmp.ts')).href;
  const code = `
    import { writeFileSync } from 'node:fs';
    import { join } from 'node:path';
    import { tempDir } from ${JSON.stringify(helper)};
    const dir = tempDir('kitvas-tmp-helper-');
    writeFileSync(join(dir, 'note.txt'), 'kept until the end');
    process.stdout.write(dir);
  `;
  const dir = execFileSync(process.execPath, ['--input-type=module', '-e', code], {
    encoding: 'utf8',
  });
  try {
    assert.ok(dir.length > 0);
    assert.equal(existsSync(dir), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
