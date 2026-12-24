import assert from 'node:assert/strict';
import { readdirSync, renameSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  createFsDraftStore,
  REPLACE_SUFFIX,
  type ReplaceIo,
} from '../../../src/drafts/adapters/fs-draft-store.ts';
import { createDraft, type DraftStore } from '../../../src/drafts/index.ts';
import { NOW, TINY, tempDrafts } from '../../helpers/draft/drafts.ts';
import { tempDir } from '../../helpers/tmp.ts';

const HERO = 'v1/src/tsx/sections/Hero.tsx';
const SCSS = 'v1/src/scss/sections/hero.scss';
/** A file that is not there. */
const GONE = 'v1/src/tsx/sections/Gone.tsx';

/** The temporary files `replaceAll` left anywhere in a draft. */
const leftovers = (root: string): string[] =>
  readdirSync(join(root, 'shop'), { recursive: true, encoding: 'utf8' }).filter((name) =>
    name.endsWith(REPLACE_SUFFIX),
  );

/** A `shop` draft whose store makes some of its `replaceAll` calls through `io`. */
function shopWith(io: Partial<ReplaceIo>): { store: DraftStore; root: string } {
  const { root } = tempDrafts();
  const store = createFsDraftStore(root, io);
  createDraft(store, { slug: 'shop', title: 'Shop', kit: TINY, now: NOW });
  store.writeText('shop', HERO, 'hero 1\n');
  store.writeText('shop', SCSS, '.hero {}\n');
  return { store, root };
}

/** A removal first, so the failing rename comes after it. */
const FILES = [
  { relPath: SCSS, text: null },
  { relPath: HERO, text: 'hero 2\n' },
];

/** Renames on the disk, except the calls (counted from 1) that `fails` picks. */
function renamesFailing(fails: (call: number) => boolean): {
  io: Partial<ReplaceIo>;
  calls: () => number;
} {
  let calls = 0;
  const io: Partial<ReplaceIo> = {
    rename(source, target) {
      calls += 1;
      if (fails(calls)) throw new Error('disk gone');
      renameSync(source, target);
    },
  };
  return { io, calls: () => calls };
}

test('a write through a link is refused and the folder it leads to stays as it was', () => {
  const { store, root } = shopWith({});
  const away = tempDir();
  writeFileSync(join(away, 'kept.txt'), 'kept');
  // A junction on Windows, which needs no rights; elsewhere the type is ignored.
  symlinkSync(away, join(root, 'shop', 'v1', 'linked'), 'junction');
  const refused = { code: 'DRAFT_INVALID' };
  const through = 'v1/linked/new.txt';
  assert.throws(() => store.writeText('shop', through, 'x'), refused);
  assert.throws(() => store.makeDir('shop', 'v1/linked/folder'), refused);
  assert.throws(() => store.copyDir('shop', 'v1/src', 'v1/linked/src'), refused);
  assert.throws(
    () =>
      store.replaceAll('shop', [
        { relPath: HERO, text: 'hero 2\n' },
        { relPath: through, text: 'x' },
      ]),
    refused,
  );
  assert.deepEqual(readdirSync(away), ['kept.txt']);
  assert.equal(store.readText('shop', HERO), 'hero 1\n');
  // A new file in a new folder is no link.
  store.writeText('shop', 'v1/src/tsx/things/new/A.tsx', 'a');
  assert.equal(store.readText('shop', 'v1/src/tsx/things/new/A.tsx'), 'a');
});

test('replaceAll refuses a link planted where it writes a text before the move', () => {
  const { store, root } = shopWith({});
  const away = tempDir();
  symlinkSync(away, join(root, 'shop', `${HERO}${REPLACE_SUFFIX}`), 'junction');
  assert.throws(() => store.replaceAll('shop', [{ relPath: HERO, text: 'hero 2\n' }]), {
    code: 'DRAFT_INVALID',
  });
  assert.equal(store.readText('shop', HERO), 'hero 1\n');
});

test('replaceAll with text null removes the file beside the ones it writes', () => {
  const { store, root } = shopWith({});
  // A file that is not there is already removed.
  store.replaceAll('shop', [...FILES, { relPath: GONE, text: null }]);
  assert.equal(store.readText('shop', HERO), 'hero 2\n');
  assert.equal(store.exists('shop', SCSS), false);
  assert.equal(store.exists('shop', GONE), false);
  assert.deepEqual(leftovers(root), []);
});

test('a failed rename after a removal puts the removed file back', () => {
  const renames = renamesFailing((call) => call === 2);
  const { store, root } = shopWith(renames.io);
  assert.throws(() => store.replaceAll('shop', FILES), /disk gone/);
  // The removed file was moved aside (1), and moved back (3) after the failure (2).
  assert.equal(renames.calls(), 3);
  assert.equal(store.readText('shop', SCSS), '.hero {}\n');
  assert.equal(store.readText('shop', HERO), 'hero 1\n');
  assert.deepEqual(leftovers(root), []);
});

test('when the rename back fails too, the removed file is written back from memory', () => {
  const renames = renamesFailing((call) => call >= 2);
  const { store, root } = shopWith(renames.io);
  assert.throws(() => store.replaceAll('shop', FILES), /disk gone/);
  assert.equal(renames.calls(), 3);
  assert.equal(store.readText('shop', SCSS), '.hero {}\n');
  assert.equal(store.readText('shop', HERO), 'hero 1\n');
  assert.deepEqual(leftovers(root), []);
});
