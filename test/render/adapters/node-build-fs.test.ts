import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { tempDir } from '../../helpers/tmp.ts';

test('a digest follows the file: the same text gives the same one, a new text a new one', () => {
  const dir = tempDir();
  const fs = createNodeBuildFs();
  const file = join(dir, 'a.ts');
  writeFileSync(file, 'one');
  const first = fs.digest(file);
  assert.match(first ?? '', /^[0-9a-f]{64}$/);
  assert.equal(fs.digest(file), first, 'read again, nothing changed');
  writeFileSync(file, 'two!');
  assert.notEqual(fs.digest(file), first);
  writeFileSync(file, 'one');
  assert.equal(fs.digest(file), first, 'the same text again');
});

test('a missing file and a folder have no digest', () => {
  const dir = tempDir();
  const fs = createNodeBuildFs();
  const file = join(dir, 'gone.ts');
  writeFileSync(file, 'here');
  assert.notEqual(fs.digest(file), null);
  rmSync(file);
  assert.equal(fs.digest(file), null);
  mkdirSync(join(dir, 'folder'));
  assert.equal(fs.digest(join(dir, 'folder')), null);
});
