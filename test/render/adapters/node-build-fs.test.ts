import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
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

test('syncDir levels a folder with its source without emptying it', () => {
  // Before the fix a folder was emptied and refilled, so a reader in between saw files missing.
  const dir = tempDir();
  const fs = createNodeBuildFs();
  const from = join(dir, 'from');
  const to = join(dir, 'to');
  mkdirSync(join(from, 'deep'), { recursive: true });
  mkdirSync(to);
  writeFileSync(join(from, 'a.png'), 'same');
  writeFileSync(join(from, 'b.png'), 'new text');
  writeFileSync(join(from, 'deep', 'c.png'), 'deep');
  writeFileSync(join(to, 'a.png'), 'same');
  writeFileSync(join(to, 'b.png'), 'old');
  writeFileSync(join(to, 'stale.png'), 'gone from the source');
  const keptAt = statSync(join(to, 'a.png')).mtimeMs;
  fs.syncDir(from, to);
  assert.deepEqual(fs.listFiles(to), ['a.png', 'b.png', 'deep/c.png']);
  assert.equal(readFileSync(join(to, 'b.png'), 'utf8'), 'new text');
  assert.equal(statSync(join(to, 'a.png')).mtimeMs, keptAt, 'an unchanged file is not rewritten');
});

test('syncDir with no source leaves no files and does not throw', () => {
  const dir = tempDir();
  const fs = createNodeBuildFs();
  mkdirSync(join(dir, 'to'));
  writeFileSync(join(dir, 'to', 'old.png'), 'x');
  fs.syncDir(join(dir, 'missing'), join(dir, 'to'));
  assert.deepEqual(fs.listFiles(join(dir, 'to')), []);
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
