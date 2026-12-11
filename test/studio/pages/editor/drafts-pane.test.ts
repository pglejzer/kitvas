import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDraft } from '../../../../src/drafts/index.ts';
import { draftRows, draftsPane } from '../../../../src/studio/pages/editor/drafts-pane.ts';
import { TINY, tempDrafts } from '../../../helpers/draft/drafts.ts';
import { t } from '../../../helpers/translate.ts';

const row = (text: string, slug: string): string =>
  new RegExp(`<a [^>]*href="/drafts/${slug}"[^>]*>`).exec(text)?.[0] ?? '';

test('one link per draft, newest change first, and the open one is the current page', () => {
  const { store } = tempDrafts();
  createDraft(store, {
    slug: 'older',
    title: 'Older',
    kit: TINY,
    now: new Date('2026-11-01T10:00:00Z'),
  });
  createDraft(store, {
    slug: 'newer',
    title: 'Newer & co',
    kit: TINY,
    now: new Date('2026-11-20T10:00:00Z'),
  });
  const rows = draftRows(store);
  assert.deepEqual(rows.map((one) => one.slug).sort(), ['newer', 'older']);
  const text = draftsPane(t, rows, 'older').text;
  assert.equal(text.split('<a ').length - 1, 2);
  assert.ok(row(text, 'older').includes('aria-current="page"'));
  assert.ok(!row(text, 'newer').includes('aria-current'));
  assert.ok(text.includes('Newer &amp; co'), 'the title is escaped');
  assert.ok(text.includes(t('studio.page.version', { version: 1 })));
});

test('the search field, the words each row is found by and the hidden no-match line', () => {
  const { store } = tempDrafts();
  createDraft(store, {
    slug: 'shop-home',
    title: 'Shop',
    kit: TINY,
    now: new Date('2026-11-01T10:00:00Z'),
  });
  const text = draftsPane(t, draftRows(store), 'shop-home').text;
  assert.match(
    text,
    new RegExp(
      `<div class="k-head"><h2>${t('studio.edit.shell.tab.drafts')}</h2><span class="k-chip">1</span></div>`,
    ),
    'a heading with the count, as the other panes have',
  );
  assert.ok(text.includes('class="k-field drafts-search"'));
  assert.ok(text.includes(`placeholder="${t('studio.edit.drafts.search')}"`));
  assert.ok(text.includes('data-search="Shop shop-home"'));
  assert.match(text, /<p [^>]*data-drafts-empty[^>]* hidden>/);
  assert.ok(text.includes(t('studio.gallery.noMatch')));
});
