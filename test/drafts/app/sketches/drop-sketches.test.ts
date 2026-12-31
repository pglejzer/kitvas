// The sketches of a draft leave it for the trash whole: nothing is lost, whatever fails on the way.

import assert from 'node:assert/strict';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { createFsDraftStore } from '../../../../src/drafts/adapters/fs-draft-store.ts';
import {
  addVersion,
  createDraft,
  type DraftStore,
  dropSketches,
  latestVersion,
  listDeleted,
  loadDraft,
  parseDeletedFile,
  parseDraft,
  restoreDraft,
  saveDraft,
} from '../../../../src/drafts/index.ts';
import { KitvasError } from '../../../../src/shared/index.ts';
import { shopDraft, TINY, tempDrafts, writeVersionFiles } from '../../../helpers/draft/drafts.ts';

const AT = new Date('2026-11-24T10:15:30.123Z');
const TITLE = 'Shop: sketches';
const SKETCHES = 'src/tsx/sections/Sketches.tsx';
const BUILT = 'build/html/index.html';
/** Bytes that are no text, so a copy through a string would show. */
const PICTURE = Buffer.from([0x89, 0xff, 0x00, 0x0d, 0x0a, 0xfe]);

const hasCode = (code: string) => (error: unknown) =>
  error instanceof KitvasError && error.code === code;

const madeAt = (version: number): Date => new Date(Date.UTC(2026, 10, 23, 8, version));

/** Versions 1 to `count` of the draft are sketches, the version after them is the built page. */
function pickSketches(store: DraftStore, slug = 'shop', count = 1): void {
  writeVersionFiles(store, slug, 1, { [SKETCHES]: 'export {};\r\n', [BUILT]: '<p>sketches</p>' });
  for (let version = 2; version <= count + 1; version += 1) {
    addVersion(store, slug, madeAt(version));
  }
  store.replaceAll(slug, [{ relPath: `v${count + 1}/${SKETCHES}`, text: null }]);
  writeVersionFiles(store, slug, count + 1, { [BUILT]: '<p>page</p>' });
}

const texts = (store: DraftStore, slug: string): Record<string, string | undefined> =>
  Object.fromEntries(store.files(slug, '.').map((file) => [file, store.readText(slug, file)]));

const numbers = (store: DraftStore, slug: string): number[] =>
  loadDraft(store, slug).versions.map((version) => version.number);

const held = (): Error => Object.assign(new Error('held'), { code: 'EPERM' });

test('the sketches move whole into a deleted draft of their own, and come back byte for byte', () => {
  const { store, root } = shopDraft();
  pickSketches(store);
  writeVersionFiles(store, 'shop', 1, { 'src/img/dial.png': '' });
  writeFileSync(join(root, 'shop', 'v1', 'src', 'img', 'dial.png'), PICTURE);
  saveDraft(store, 'shop', {
    ...loadDraft(store, 'shop'),
    kind: 'rework',
    rework: { source: 'url' },
    writing: 2,
  });
  const before = loadDraft(store, 'shop');
  const files = store.files('shop', 'v1');
  const page = store.files('shop', 'v2');

  const deleted = dropSketches(store, 'shop', TITLE, AT);
  assert.deepEqual(deleted, {
    slug: 'shop-sketches',
    title: TITLE,
    deletedAt: AT.toISOString(),
    entry: 'shop-sketches~20261124T101530123Z',
  });
  assert.deepEqual(listDeleted(store), [deleted]);
  const read = (file: string): unknown =>
    JSON.parse(store.trash.readText(deleted.entry, file) ?? 'null');
  assert.deepEqual(parseDeletedFile(read('deleted.json')), {
    schemaVersion: 1,
    slug: 'shop-sketches',
    title: TITLE,
    deletedAt: AT.toISOString(),
  });
  const sketches = {
    schemaVersion: 1,
    slug: 'shop-sketches',
    title: TITLE,
    kind: 'screen',
    kit: TINY,
    createdAt: before.createdAt,
    versions: before.versions.slice(0, 1),
  };
  assert.deepEqual(parseDraft(read('draft.json'), 'shop-sketches'), sketches);

  // The draft keeps its page under its own number, and everything else it says.
  assert.equal(existsSync(join(root, 'shop', 'v1')), false);
  assert.deepEqual(loadDraft(store, 'shop'), { ...before, versions: before.versions.slice(1) });
  assert.deepEqual(store.files('shop', 'v2'), page);
  assert.equal(addVersion(store, 'shop', AT).version, 3);

  restoreDraft(store, 'shop-sketches');
  const back = loadDraft(store, 'shop-sketches');
  assert.deepEqual(back, sketches);
  assert.equal(latestVersion(back), 1);
  assert.deepEqual(store.files('shop-sketches', 'v1'), files);
  assert.equal(store.readText('shop-sketches', `v1/${SKETCHES}`), 'export {};\r\n');
  const picture = join(root, 'shop-sketches', 'v1', 'src', 'img', 'dial.png');
  assert.deepEqual(readFileSync(picture), PICTURE);
  assert.equal(addVersion(store, 'shop-sketches', AT).version, 2);
});

test('several versions of sketches go together, under their own numbers and dates', () => {
  const { store } = shopDraft();
  pickSketches(store, 'shop', 2);
  const { versions } = loadDraft(store, 'shop');
  dropSketches(store, 'shop', TITLE, AT);
  assert.deepEqual(numbers(store, 'shop'), [3]);
  restoreDraft(store, 'shop-sketches');
  assert.deepEqual(loadDraft(store, 'shop-sketches').versions, versions.slice(0, 2));
  for (const version of [1, 2]) {
    assert.ok(store.exists('shop-sketches', `v${version}/${SKETCHES}`));
  }
});

test('a version below the latest without sketches stays in the draft', () => {
  const { store } = shopDraft();
  pickSketches(store);
  addVersion(store, 'shop', madeAt(3));
  writeVersionFiles(store, 'shop', 3, { [BUILT]: '<p>next</p>' });
  dropSketches(store, 'shop', TITLE, AT);
  assert.deepEqual(numbers(store, 'shop'), [2, 3]);
  assert.ok(store.exists('shop', `v2/${BUILT}`));
});

test('sketches with no built page after them stay, with nothing changed', () => {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, { [SKETCHES]: '', [BUILT]: '' });
  const refused = (version: number): void => {
    const before = texts(store, 'shop');
    assert.throws(
      () => dropSketches(store, 'shop', TITLE, AT),
      (error: unknown) => {
        assert.ok(error instanceof KitvasError);
        assert.equal(error.code, 'SKETCHES_IN_USE');
        assert.deepEqual(error.params, { slug: 'shop', version });
        return true;
      },
    );
    assert.deepEqual(texts(store, 'shop'), before);
    assert.deepEqual(store.trash.entries(), []);
  };
  refused(1);
  // The page is started but still holds the sketches, then holds none but is not built.
  addVersion(store, 'shop', madeAt(2));
  writeVersionFiles(store, 'shop', 2, { [BUILT]: '' });
  refused(2);
  store.replaceAll('shop', [
    { relPath: `v2/${SKETCHES}`, text: null },
    { relPath: `v2/${BUILT}`, text: null },
  ]);
  refused(2);
});

test('a draft with no sketches is refused, with nothing changed', () => {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, { [BUILT]: '' });
  const before = texts(store, 'shop');
  assert.throws(() => dropSketches(store, 'shop', TITLE, AT), hasCode('SKETCHES_NOT_FOUND'));
  assert.deepEqual(texts(store, 'shop'), before);
  assert.deepEqual(store.trash.entries(), []);
  assert.throws(() => dropSketches(store, 'nope', TITLE, AT), hasCode('DRAFT_NOT_FOUND'));
});

test('a long slug is cut so the name of the sketches is still a slug', () => {
  const { store } = tempDrafts();
  const slug = 'a'.repeat(63);
  createDraft(store, { slug, title: 'Long', kit: TINY, now: AT });
  pickSketches(store, slug);
  const deleted = dropSketches(store, slug, TITLE, AT);
  assert.equal(deleted.slug, `${'a'.repeat(54)}-sketches`);
  assert.equal(deleted.slug.length, 63);
  restoreDraft(store, deleted.slug);
  assert.deepEqual(numbers(store, deleted.slug), [1]);
});

test('a folder another program holds leaves the draft as it was, a folder already moved too', () => {
  const { store: free, root } = shopDraft();
  pickSketches(free, 'shop', 2);
  const before = texts(free, 'shop');
  const moved: string[] = [];
  const store = createFsDraftStore(
    root,
    {},
    {
      io: {
        move(from, to) {
          if (basename(from) === 'v1') throw held();
          renameSync(from, to);
          moved.push(basename(from));
        },
      },
    },
  );
  assert.throws(() => dropSketches(store, 'shop', TITLE, AT), hasCode('DRAFT_LOCKED'));
  assert.deepEqual(moved, ['v2', 'v2']);
  assert.deepEqual(texts(free, 'shop'), before);
  assert.deepEqual(free.trash.entries(), []);
  // Nothing in the way any more: the same command does it.
  dropSketches(free, 'shop', TITLE, AT);
  assert.deepEqual(numbers(free, 'shop'), [3]);
});

test('a folder that cannot come back either stays in the trash, never removed', () => {
  const { store: free, root } = shopDraft();
  pickSketches(free, 'shop', 2);
  const trash = join(dirname(root), 'trash');
  const store = createFsDraftStore(
    root,
    {},
    {
      io: {
        move(from, to) {
          if (basename(from) === 'v1' || from.startsWith(trash)) throw held();
          renameSync(from, to);
        },
      },
    },
  );
  assert.throws(() => dropSketches(store, 'shop', TITLE, AT), hasCode('DRAFT_LOCKED'));
  assert.deepEqual(numbers(free, 'shop'), [1, 3]);
  assert.ok(free.exists('shop', `v1/${SKETCHES}`));
  const [entry] = free.trash.entries();
  assert.ok(entry);
  assert.equal(free.trash.readText(entry, `v2/${SKETCHES}`), 'export {};\r\n');
});

test('a run that died before the move is finished by the next one', () => {
  const { store } = shopDraft();
  pickSketches(store);
  const draft = loadDraft(store, 'shop');
  // What such a run leaves: the draft no longer names version 1, and its folder is still there.
  saveDraft(store, 'shop', { ...draft, versions: draft.versions.slice(1) });
  dropSketches(store, 'shop', TITLE, AT);
  assert.equal(store.exists('shop', 'v1'), false);
  restoreDraft(store, 'shop-sketches');
  assert.deepEqual(loadDraft(store, 'shop-sketches').versions, [
    { number: 1, createdAt: draft.createdAt },
  ]);
  assert.ok(store.exists('shop-sketches', `v1/${SKETCHES}`));
});

test('a version another process adds meanwhile is kept', () => {
  const { store: real } = shopDraft();
  pickSketches(real);
  let added = false;
  const store: DraftStore = {
    ...real,
    trash: {
      ...real.trash,
      writeText(entry, relPath, text) {
        if (!added) addVersion(real, 'shop', madeAt(3));
        added = true;
        real.trash.writeText(entry, relPath, text);
      },
    },
  };
  dropSketches(store, 'shop', TITLE, AT);
  assert.deepEqual(numbers(real, 'shop'), [2, 3]);
});
