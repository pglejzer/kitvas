import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { originalOf } from '../../../../src/checks/app/rework/original.ts';
import type { DraftStore } from '../../../../src/drafts/index.ts';
import { shopDraft } from '../../../helpers/draft/drafts.ts';
import { BAR_WIDTH } from '../../../helpers/draft/widths.ts';

const source = (fields: Record<string, unknown>) =>
  JSON.stringify({
    schemaVersion: 1,
    source: 'url',
    url: 'https://example.test/',
    files: [],
    capturedAt: '2026-12-21T10:00:00.000Z',
    widths: [390, 1280],
    measured: true,
    ...fields,
  });

const dirOf = (store: DraftStore) => store.dir('shop');

test('a draft with no before folder has no original', () => {
  const { store } = shopDraft();
  assert.equal(originalOf(store, 'shop'), undefined);
});

test('a rework from a URL gives its shots and no parts when the shots were not cut', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'before/source.json', source({}));
  const original = originalOf(store, 'shop');
  assert.ok(original);
  assert.deepEqual(original.shots, [
    join(dirOf(store), 'before', 'shots', '390.png'),
    join(dirOf(store), 'before', 'shots', '1280.png'),
  ]);
  assert.deepEqual(original.parts, []);
  assert.deepEqual(original.pictures, []);
});

test('the parts are found by number until one is missing, top first, width by width', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'before/source.json', source({}));
  for (const name of ['390.part01', '390.part02', '1280.part01', '1280.part03']) {
    store.writeText('shop', `before/shots/parts/${name}.png`, 'x');
  }
  const parts = join(dirOf(store), 'before', 'shots', 'parts');
  assert.deepEqual(originalOf(store, 'shop')?.parts, [
    join(parts, '390.part01.png'),
    join(parts, '390.part02.png'),
    join(parts, '1280.part01.png'),
  ]);
});

test('each width at which the original changes comes with its pictures, a tall one in parts', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'before/source.json', source({}));
  assert.equal('widths' in (originalOf(store, 'shop') ?? {}), false);
  store.writeText('shop', 'before/widths.json', JSON.stringify({ widths: [BAR_WIDTH] }));
  store.writeText('shop', 'before/shots/parts/969.part01.png', 'x');
  store.writeText('shop', 'before/shots/parts/969.part02.png', 'x');
  const shots = join(dirOf(store), 'before', 'shots');
  assert.deepEqual(originalOf(store, 'shop')?.widths, [
    {
      ...BAR_WIDTH,
      shots: [
        join(shots, 'parts', '969.part01.png'),
        join(shots, 'parts', '969.part02.png'),
        join(shots, '970.png'),
      ],
    },
  ]);
});

test('only the pictures that are saved are given, with what each stood by', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'before/source.json', source({}));
  store.writeText(
    'shop',
    'before/inventory.json',
    JSON.stringify({
      items: [],
      pictures: [
        {
          src: 'https://example.test/a.png',
          natural: [800, 400],
          drawn: [400, 200],
          alt: 'A mug',
          near: 'Our mugs',
          widths: [390, 1280],
          file: 'a.png',
        },
        {
          src: 'https://example.test/b.png',
          natural: null,
          drawn: [300, 100],
          near: '',
          widths: [1280],
        },
      ],
    }),
  );
  assert.deepEqual(originalOf(store, 'shop')?.pictures, [
    { file: 'a.png', near: 'Our mugs', alt: 'A mug', natural: [800, 400], drawn: [400, 200] },
  ]);
});

test('a rework from images gives the images as its shots', () => {
  const { store } = shopDraft();
  store.writeText(
    'shop',
    'before/source.json',
    source({
      source: 'image',
      url: null,
      files: ['one.png', 'two.png'],
      widths: [],
      measured: false,
    }),
  );
  const original = originalOf(store, 'shop');
  assert.deepEqual(original?.shots, [
    join(dirOf(store), 'before', 'images', 'one.png'),
    join(dirOf(store), 'before', 'images', 'two.png'),
  ]);
  assert.deepEqual(original?.parts, []);
});
