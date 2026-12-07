import assert from 'node:assert/strict';
import { mkdirSync, realpathSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createBuildMemory, keepBuildFiles } from '../../../src/studio/frame/build-memory.ts';
import { tempDir } from '../../helpers/tmp.ts';

/**
 * A new temp folder by its real path, as the studio's handler looks files up: on macOS the temp
 * folder is reached through a link.
 */
const folder = (): string => realpathSync.native(tempDir('kitvas-memory-'));

/** A file written under `<root>/build/<rel>`, as a build does. */
function written(root: string, rel: string, text: string): string {
  const file = join(root, 'build', ...rel.split('/'));
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, text);
  return file;
}

test('a file kept is answered from memory', () => {
  const root = folder();
  const memory = createBuildMemory();
  const file = written(root, 'js/index.js', 'let a;');
  memory.remember(file, 'let a;');
  assert.equal(memory.read(file)?.toString(), 'let a;');
});

test('a file written again by another program is not answered', () => {
  const root = folder();
  const memory = createBuildMemory();
  const file = written(root, 'css/index.css', 'a{}');
  memory.remember(file, 'a{}');
  writeFileSync(file, 'a{color:red}');
  assert.equal(memory.read(file), undefined);

  // The same size with another time is not the file that was kept either.
  const same = written(root, 'js/index.js', 'let a;');
  memory.remember(same, 'let a;');
  utimesSync(same, new Date(0), new Date(1000));
  assert.equal(memory.read(same), undefined);
});

test('only the build files of a page are kept, and at most 16', () => {
  const root = folder();
  const memory = createBuildMemory();
  const other = written(root, 'html/index.html', '<p>');
  memory.remember(other, '<p>');
  assert.equal(memory.read(other), undefined);

  const files = Array.from({ length: 17 }, (_, index) => {
    const file = written(root, `js/${index}.js`, `let a${index};`);
    memory.remember(file, `let a${index};`);
    return file;
  });
  assert.equal(memory.read(files[0] ?? ''), undefined);
  assert.equal(memory.read(files[1] ?? '')?.toString(), 'let a1;');
  assert.equal(memory.read(files[16] ?? '')?.toString(), 'let a16;');
});

test('a wrapped writer writes the file and keeps its bytes', () => {
  const root = folder();
  const memory = createBuildMemory();
  const file = join(root, 'build', 'js', 'index.js');
  const fs = keepBuildFiles(
    {
      writeText(path: string, text: string) {
        mkdirSync(join(path, '..'), { recursive: true });
        writeFileSync(path, text);
      },
    },
    memory,
  );
  fs.writeText(file, 'let b;');
  assert.equal(memory.read(file)?.toString(), 'let b;');
});
