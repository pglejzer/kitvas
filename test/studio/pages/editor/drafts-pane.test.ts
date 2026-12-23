import assert from 'node:assert/strict';
import { readdirSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createDraft, type DraftStore } from '../../../../src/drafts/index.ts';
import { createFolderKitStore } from '../../../../src/kit/adapters/folder-store.ts';
import { draftRows, draftsPane } from '../../../../src/studio/pages/editor/drafts-pane.ts';
import { TINY, tempDrafts } from '../../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../../helpers/kit/kits.ts';
import { t } from '../../../helpers/translate.ts';

const NOW = new Date('2026-11-20T12:00:00Z');
/** A kit the project does not have: it is named by its id. */
const OTHER = { ...TINY, id: 'ghost' };

const make = (
  { store, root }: ReturnType<typeof tempDrafts>,
  slug: string,
  title: string,
  day: string,
  kit = TINY,
): void => {
  const then = new Date(`${day}T12:00:00Z`);
  createDraft(store, { slug, title, kit, now: then });
  // A draft's change time is also its newest source file's, so the files are made that old.
  const src = join(root, slug, 'v1', 'src');
  for (const entry of readdirSync(src, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) utimesSync(join(entry.parentPath, entry.name), then, then);
  }
};

const pane = (store: DraftStore, open = ''): string => {
  const deps = {
    drafts: store,
    kits: createFolderKitStore(FIXTURE_KITS),
    frame: { port: 5001, key: 'k3y' },
  };
  return draftsPane(t, draftRows(deps, '127.0.0.1:5000'), open, NOW).text;
};

const row = (text: string, slug: string): string =>
  new RegExp(`<a [^>]*href="/drafts/${slug}"[^>]*>.*?</a>`).exec(text)?.[0] ?? '';

test('one link per draft, grouped by time, newest first, with no empty group', () => {
  const drafts = tempDrafts();
  const { store } = drafts;
  make(drafts, 'older', 'Older', '2026-09-01');
  make(drafts, 'newer', 'Newer & co', '2026-11-20');
  make(drafts, 'middle', 'Middle', '2026-11-19');
  const text = pane(store, 'older');
  assert.equal(text.split('<a ').length - 1, 3);
  const headings = [...text.matchAll(/<h3 [^>]*>([^<]*)<\/h3>/g)].map((found) => found[1]);
  assert.deepEqual(headings, [
    t('studio.library.time.today'),
    t('studio.library.time.yesterday'),
    t('studio.library.time.earlier'),
  ]);
  assert.ok(text.indexOf('/drafts/newer') < text.indexOf('/drafts/middle'));
  assert.ok(text.indexOf('/drafts/middle') < text.indexOf('/drafts/older'));
  assert.ok(row(text, 'older').includes('aria-current="page"'));
  assert.ok(!row(text, 'newer').includes('aria-current'));
  assert.ok(row(text, 'newer').includes('title="Newer &amp; co">Newer &amp; co<'));
});

test('two drafts of one title are told apart by their kit', () => {
  const drafts = tempDrafts();
  const { store } = drafts;
  make(drafts, 'trip-a', 'Travel', '2026-11-20');
  make(drafts, 'trip-b', 'Travel', '2026-11-20', OTHER);
  const text = pane(store);
  const about = (kit: string): string => t('studio.edit.drafts.kitVersion', { kit, version: 1 });
  assert.ok(row(text, 'trip-b').includes(about('ghost')));
  assert.ok(!row(text, 'trip-a').includes(about('ghost')));
  assert.ok(!row(text, 'trip-a').includes(`>${t('studio.page.version', { version: 1 })}<`));
  assert.match(text, /data-search="Travel trip-a [^"]*tiny"/i);
  assert.ok(text.includes('data-search="Travel trip-b ghost"'));
});

test('with a single kit the row says the version only', () => {
  const drafts = tempDrafts();
  const { store } = drafts;
  make(drafts, 'one', 'One', '2026-11-20');
  make(drafts, 'two', 'Two', '2026-11-20');
  const text = pane(store);
  assert.ok(row(text, 'one').includes(`>${t('studio.page.version', { version: 1 })}<`));
});

test('a draft with a card picture shows it; one without has an empty box', () => {
  const drafts = tempDrafts();
  const { store } = drafts;
  make(drafts, 'shot', 'Shot', '2026-11-20');
  make(drafts, 'bare', 'Bare', '2026-11-20');
  store.writeText('shot', 'v1/build/shots/card.webp', 'RIFF');
  const text = pane(store);
  assert.match(row(text, 'shot'), /<span class="drafts-pic"><img [^>]*alt=""[^>]*loading="lazy"/);
  assert.ok(row(text, 'bare').includes('<span class="drafts-pic"></span>'));
});

test('the search field, the heading with the count and the hidden no-match line', () => {
  const drafts = tempDrafts();
  const { store } = drafts;
  make(drafts, 'shop-home', 'Shop', '2026-11-01');
  const text = pane(store, 'shop-home');
  assert.match(
    text,
    new RegExp(
      `<div class="k-head"><h2>${t('studio.edit.shell.tab.drafts')}</h2><span class="k-chip">1</span></div>`,
    ),
    'a heading with the count, as the other panes have',
  );
  assert.ok(text.includes('class="k-field drafts-search"'));
  assert.ok(text.includes(`placeholder="${t('studio.edit.drafts.search')}"`));
  assert.match(text, /<p [^>]*data-drafts-empty[^>]* hidden>/);
  assert.ok(text.includes(t('studio.gallery.noMatch')));
});
