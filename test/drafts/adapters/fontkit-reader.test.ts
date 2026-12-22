import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createFontReader } from '../../../src/drafts/adapters/fontkit-reader.ts';
import { lettersOf } from '../../../src/drafts/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { tempDir } from '../../helpers/tmp.ts';

const LATIN = join(PLUGIN_ROOT, 'kits', 'kitvas-ui', 'fonts', 'figtree-latin-wght-normal.woff2');

const reader = (project = tempDir()) => createFontReader({ roots: [PLUGIN_ROOT], project });

test('a variable font is set to the weight asked for', async () => {
  const read = reader();
  const bold = lettersOf('kitvas', await read(LATIN, 700, 'kitvas'));
  const regular = lettersOf('kitvas', await read(LATIN, 400, 'kitvas'));
  assert.equal(bold.font, 'Figtree');
  assert.deepEqual([bold.weight, regular.weight], [700, 400]);
  assert.equal(bold.letters.map(({ char }) => char).join(''), 'kitvas');
  assert.ok(bold.capHeight > bold.xHeight && bold.xHeight > 0);
  for (const [at, letter] of bold.letters.entries()) {
    assert.match(letter.d, /^M.*Z$/);
    assert.notEqual(letter.d, regular.letters[at]?.d);
  }
});

test('a weight past the range of the font is held to it', async () => {
  assert.equal((await reader()(LATIN, 100, 'k')).weight, 300);
});

test('the open licence of the font is read', async () => {
  const set = await reader()(LATIN, 700, 'k');
  assert.equal(lettersOf('k', set).licence, 'SIL Open Font License');
});

test('a pair is kerned, and two letters never become one shape', async () => {
  const read = reader();
  const width = async (text: string) => lettersOf(text, await read(LATIN, 700, text)).width;
  assert.ok((await width('AV')) < (await width('A')) + (await width('V')) - 0.1);
  assert.equal(lettersOf('fi', await read(LATIN, 700, 'fi')).letters.length, 2);
});

test('a letter the first file of a package lacks comes from the second', async () => {
  const set = await reader(PLUGIN_ROOT)('npm:@fontsource-variable/figtree', 700, 'Erdők');
  const { letters } = lettersOf('Erdők', set);
  assert.equal(letters.map(({ char }) => char).join(''), 'Erdők');
});

test('a package without the asked weight gives the nearest', async () => {
  const project = tempDir();
  const files = join(project, 'node_modules', 'acme-sans', 'files');
  mkdirSync(files, { recursive: true });
  writeFileSync(join(files, '..', 'package.json'), '{}');
  writeFileSync(join(files, 'acme-sans-latin-400-normal.woff2'), 'not a font');
  copyFileSync(LATIN, join(files, 'acme-sans-latin-600-normal.woff2'));
  const set = await reader(project)('npm:acme-sans', 700, 'k');
  assert.equal(set.family, 'Figtree');
});

test('a letter the font lacks, a file that is no font and a missing package are named', async () => {
  const project = tempDir();
  const read = reader(project);
  await assert.rejects(read(LATIN, 700, 'k漢Ж漢'), {
    code: 'FONT_LETTER_MISSING',
    params: { letters: '漢 Ж', font: 'Figtree' },
  });
  writeFileSync(join(project, 'notes.ttf'), 'not a font');
  for (const file of ['notes.ttf', 'missing.ttf']) {
    await assert.rejects(read(file, 700, 'k'), {
      code: 'FONT_INVALID',
      params: { file: join(project, file) },
    });
  }
  await assert.rejects(read('npm:acme-sans', 700, 'k'), { code: 'KIT_PACKAGE_MISSING' });
});
