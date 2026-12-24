import assert from 'node:assert/strict';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createDraftCommand, runCli } from '../../../../src/cli/index.ts';
import { createFsDraftStore } from '../../../../src/drafts/adapters/fs-draft-store.ts';
import {
  createDraft,
  deleteDraft,
  listDeleted,
  restoreDraft,
} from '../../../../src/drafts/index.ts';
import { createFolderKitStore } from '../../../../src/kit/adapters/folder-store.ts';
import { initWorkspace, PLUGIN_ROOT, workspaceDir } from '../../../../src/shared/index.ts';
import { createComments } from '../../../../src/studio/share/comments/comments.ts';
import {
  dropComments,
  readComments,
  writeComments,
} from '../../../../src/studio/share/comments/file.ts';
import { NOW, TINY } from '../../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../../helpers/kit/kits.ts';
import { fakeLifecycle } from '../../../helpers/studio/fake-lifecycle.ts';
import { sharedShop } from '../../../helpers/studio/sharing.ts';
import { call, pageCookie, studioOver } from '../../../helpers/studio/studio.ts';
import { tempDir } from '../../../helpers/tmp.ts';

const LATER = new Date(NOW.getTime() + 60_000);
const AT = NOW.toISOString();
const COMMENT = {
  id: 'c1',
  who: 'host',
  by: 'Nina',
  tone: 0,
  at: AT,
  text: 'Too tight',
  edited: false,
  version: 1,
  element: null,
  done: false,
  thumbs: [],
  replies: [],
};

const file = (dir: string): string => join(dir, 'shop.json');

test('a file of an older draft of that name reads as empty and is replaced', () => {
  const dir = tempDir();
  const { store } = sharedShop();
  writeComments(dir, 'shop', AT, [COMMENT]);
  assert.deepEqual(readComments(dir, 'shop', AT), [COMMENT]);
  assert.deepEqual(readComments(dir, 'shop', LATER.toISOString()), []);
  const comments = createComments({
    dir,
    drafts: store,
    now: () => LATER,
    changed: () => undefined,
  });
  const newer = comments.of('shop', LATER.toISOString());
  const host = { id: 'host', name: 'Nina', tone: 0, host: true };
  assert.ok(newer.act(host, { act: 'add', text: 'new', element: null }, 1));
  assert.deepEqual(
    readComments(dir, 'shop', LATER.toISOString()).map((one) => one.text),
    ['new'],
  );
  assert.deepEqual(readComments(dir, 'shop', AT), []);
});

test('a file written before copies were kept reads as before, its element with no item', () => {
  const dir = tempDir();
  const { store } = sharedShop();
  writeComments(dir, 'shop', AT, [{ ...COMMENT, element: 'sections/Hero:section/Link' }]);
  const comments = createComments({ dir, drafts: store, now: () => NOW, changed: () => undefined });
  const [seen] = comments.of('shop', AT).view(1)('host');
  assert.deepEqual(seen?.element, { id: 'sections/Hero:section/Link' });
});

test('a broken file throws, and neither a comment nor a purge writes over it', () => {
  const dir = tempDir();
  const { store } = sharedShop();
  const comments = createComments({ dir, drafts: store, now: () => NOW, changed: () => undefined });
  const host = { id: 'host', name: 'Nina', tone: 0, host: true };
  for (const broken of ['{', '[]', JSON.stringify({ schemaVersion: 1, createdAt: AT })]) {
    writeFileSync(file(dir), broken);
    assert.throws(() => readComments(dir, 'shop', AT), broken);
    assert.throws(
      () => comments.of('shop', AT).act(host, { act: 'add', text: 'new', element: null }, 1),
      broken,
    );
    dropComments(dir, store, 'shop');
    assert.equal(readFileSync(file(dir), 'utf8'), broken);
  }
});

test('a file that is there but cannot be read throws, and a purge leaves it', () => {
  const dir = tempDir();
  const { store } = sharedShop();
  // A folder in the file's place: a read that fails on every system, and not as a missing file.
  mkdirSync(file(dir));
  assert.throws(() => readComments(dir, 'shop', AT), /EISDIR|EPERM/);
  dropComments(dir, store, 'shop');
  assert.ok(existsSync(file(dir)));
});

test('what is written is whole, with nothing left beside it', () => {
  const dir = join(tempDir(), 'comments');
  writeComments(dir, 'shop', AT, [COMMENT]);
  writeComments(dir, 'shop', AT, [COMMENT, { ...COMMENT, id: 'c2' }]);
  assert.deepEqual(readdirSync(dir), ['shop.json']);
  assert.equal(readComments(dir, 'shop', AT).length, 2);
});

test('the file is readable by its owner only', { skip: process.platform === 'win32' }, () => {
  const dir = join(tempDir(), 'comments');
  writeComments(dir, 'shop', AT, [COMMENT]);
  assert.equal(statSync(file(dir)).mode & 0o777, 0o600);
});

test("delete and restore keep the comments; a purge of an old copy keeps the new draft's", () => {
  const dir = tempDir();
  const { store } = sharedShop();
  writeComments(dir, 'shop', AT, [COMMENT]);
  deleteDraft(store, 'shop', NOW);
  restoreDraft(store, 'shop');
  assert.equal(readComments(dir, 'shop', AT).length, 1);

  deleteDraft(store, 'shop', NOW);
  createDraft(store, { slug: 'shop', title: 'Another', kit: TINY, now: LATER });
  writeComments(dir, 'shop', LATER.toISOString(), [COMMENT]);
  dropComments(dir, store, 'shop');
  assert.equal(readComments(dir, 'shop', LATER.toISOString()).length, 1);

  deleteDraft(store, 'shop', LATER);
  dropComments(dir, store, 'shop');
  assert.equal(existsSync(file(dir)), false);
});

test('a purge leaves the comments of a living draft that does not read', () => {
  const dir = tempDir();
  const { store } = sharedShop();
  writeComments(dir, 'shop', AT, [COMMENT]);
  // As a merge conflict leaves it.
  store.writeText('shop', 'draft.json', '<<<<<<< ours');
  dropComments(dir, store, 'shop');
  assert.ok(existsSync(file(dir)));
});

/** A DELETE as the studio's own page sends it. */
async function pageDelete(studio: Awaited<ReturnType<typeof studioOver>>['studio']) {
  const headers = {
    cookie: await pageCookie(studio),
    origin: studio.url,
    'content-type': 'application/json',
  };
  return (path: string) => call(studio.port, { method: 'DELETE', path, headers, body: '{}' });
}

test("the studio's purge drops the file, and its delete does not", async () => {
  const dir = tempDir();
  const { store } = sharedShop();
  writeComments(dir, 'shop', AT, [COMMENT]);
  const { studio } = await studioOver(store, {}, { commentsDir: dir });
  try {
    const remove = await pageDelete(studio);
    assert.equal((await remove('/api/v1/drafts/shop')).status, 200);
    assert.ok(existsSync(file(dir)));
    assert.equal((await remove('/api/v1/trash/shop')).status, 200);
    assert.equal(existsSync(file(dir)), false);
  } finally {
    await studio.close();
  }
});

test("the studio's purge removes nothing while the comments' file cannot go", async () => {
  const dir = tempDir();
  const { store } = sharedShop();
  const { studio } = await studioOver(store, {}, { commentsDir: dir });
  try {
    const remove = await pageDelete(studio);
    assert.equal((await remove('/api/v1/drafts/shop')).status, 200);
    // A folder in the file's place: a removal that fails on every system, as of a held file.
    mkdirSync(file(dir));
    const refused = await remove('/api/v1/trash/shop');
    assert.equal(refused.status, 409, refused.text);
    assert.equal((JSON.parse(refused.text) as { code: string }).code, 'DRAFT_LOCKED');
    assert.equal(listDeleted(store).length, 1);

    rmdirSync(file(dir));
    assert.equal((await remove('/api/v1/trash/shop')).status, 200);
    assert.deepEqual(listDeleted(store), []);
  } finally {
    await studio.close();
  }
});

/** `kitvas` in a new project with no studio running; `dir` holds its comments. */
function commandWithComments(dir: string) {
  const cwd = tempDir();
  initWorkspace(cwd);
  writeFileSync(join(cwd, '.kitvas', 'decisions.md'), '---\nkit: tiny\n---\n');
  const lifecycle = fakeLifecycle().deps;
  const draftsAt = (at: string) => createFsDraftStore(join(workspaceDir(at), 'drafts'));
  const command = createDraftCommand({
    draftsAt,
    kits: createFolderKitStore(FIXTURE_KITS),
    studio: { lifecycle: () => ({ ...lifecycle, files: { ...lifecycle.files, comments: dir } }) },
  });
  const io = {
    out: () => undefined,
    err: () => undefined,
    cwd,
    home: tempDir(),
    localesDir: join(PLUGIN_ROOT, 'locales'),
  };
  return {
    drafts: draftsAt(cwd),
    run: async (expected: number, ...argv: string[]): Promise<void> => {
      assert.equal(await runCli(argv, [command], io), expected, argv.join(' '));
    },
  };
}

test('draft purge with no studio drops the file, for one slug and for all', async () => {
  const dir = tempDir();
  const { run } = commandWithComments(dir);
  for (const all of [false, true]) {
    await run(0, 'draft', 'new', 'shop');
    writeFileSync(file(dir), '{}');
    await run(0, 'draft', 'delete', 'shop');
    assert.ok(existsSync(file(dir)));
    await run(0, 'draft', 'purge', all ? '--all' : 'shop');
    assert.equal(existsSync(file(dir)), false, `all: ${all}`);
  }
});

test("draft purge removes nothing while the comments' file cannot go", async () => {
  const dir = tempDir();
  const { drafts, run } = commandWithComments(dir);
  for (const which of ['shop', '--all']) {
    await run(0, 'draft', 'new', 'shop');
    await run(0, 'draft', 'delete', 'shop');
    mkdirSync(file(dir));
    await run(61, 'draft', 'purge', which);
    assert.equal(listDeleted(drafts).length, 1, which);

    rmdirSync(file(dir));
    await run(0, 'draft', 'purge', which);
    assert.deepEqual(listDeleted(drafts), [], which);
  }
});
