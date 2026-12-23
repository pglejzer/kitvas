import assert from 'node:assert/strict';
import { mkdirSync, readdirSync, rmdirSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createImageFiles, createImageStore } from '../../../src/edit/adapters/image-files.ts';
import { shopDraft, writeVersionFiles } from '../../helpers/draft/drafts.ts';
import { tempDir } from '../../helpers/tmp.ts';

test('lists the files of a version src/img folder, sorted, and no folders', () => {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, {
    'src/img/hero.png': 'png',
    'src/img/a-logo.svg': '<svg/>',
    'src/img/nested/deep.png': 'png',
  });
  const images = createImageFiles(store);
  assert.deepEqual(images('shop', 1), ['a-logo.svg', 'hero.png']);
});

test('a picture is not written, read or removed through a link', () => {
  const { store } = shopDraft();
  const away = tempDir();
  writeFileSync(join(away, 'kept.png'), 'png');
  const folder = join(store.dir('shop'), 'v1', 'src', 'img');
  rmdirSync(folder);
  // A junction on Windows, which needs no rights; elsewhere the type is ignored.
  symlinkSync(away, folder, 'junction');
  const images = createImageStore(store);
  assert.throws(() => images.write('shop', 1, 'new.png', new Uint8Array([1])), { code: 'USAGE' });
  assert.equal(images.read('shop', 1, 'kept.png'), undefined);
  assert.throws(() => images.remove('shop', 1, 'kept.png'), { code: 'USAGE' });
  assert.deepEqual(readdirSync(away), ['kept.png']);
});

test('a version without the folder, or a draft that is not there, lists nothing', () => {
  const { store } = shopDraft();
  const images = createImageFiles(store);
  assert.deepEqual(images('shop', 1), []);
  assert.deepEqual(images('shop', 7), []);
  assert.deepEqual(images('gone', 1), []);
  // An empty folder is no error either.
  mkdirSync(join(store.dir('shop'), 'v1', 'src', 'img'), { recursive: true });
  assert.deepEqual(images('shop', 1), []);
});
