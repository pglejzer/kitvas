import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createNodeBuildFs } from '../../../src/render/adapters/node-build-fs.ts';
import { KitvasError } from '../../../src/shared/index.ts';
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

test('a link is named at the folder itself and anywhere under it', () => {
  const dir = tempDir();
  const fs = createNodeBuildFs();
  const real = join(dir, 'real');
  mkdirSync(join(real, 'deep'), { recursive: true });
  writeFileSync(join(real, 'deep', 'a.png'), 'a');
  assert.equal(fs.linkIn(real), undefined);
  const nested = join(real, 'deep', 'link');
  mkdirSync(join(dir, 'elsewhere'));
  symlinkSync(join(dir, 'elsewhere'), nested, 'junction');
  assert.equal(fs.linkIn(real), nested);
  assert.equal(fs.linkIn(nested), nested);
});

test('nothing is written, copied or removed through a link inside .kitvas', () => {
  const dir = tempDir();
  const outside = tempDir();
  mkdirSync(join(outside, 'kept'));
  writeFileSync(join(outside, 'kept', 'a.txt'), 'mine');
  const from = join(dir, 'from');
  mkdirSync(from);
  writeFileSync(join(from, 'b.png'), 'new');
  const catalog = join(dir, '.kitvas', 'cache', 'catalog', 'tiny');
  mkdirSync(catalog, { recursive: true });
  const previews = join(catalog, 'previews');
  symlinkSync(outside, previews, 'junction');
  const fs = createNodeBuildFs();
  const refused = (error: unknown): boolean =>
    error instanceof KitvasError && error.code === 'WORKSPACE_LINK';
  assert.throws(() => fs.remove(join(previews, 'kept')), refused);
  assert.throws(() => fs.writeText(join(previews, 'c.txt'), 'c'), refused);
  assert.throws(() => fs.syncDir(from, previews), refused);
  assert.throws(() => fs.copyFile(join(from, 'b.png'), join(previews, 'b.png')), refused);
  assert.deepEqual(fs.listFiles(outside), ['kept/a.txt']);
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
