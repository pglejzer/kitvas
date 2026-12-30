import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addVersion, createDraft, type DraftStore } from '../../../../src/drafts/index.ts';
import { createFolderKitStore } from '../../../../src/kit/adapters/folder-store.ts';
import { escapeHtml } from '../../../../src/studio/pages/html.ts';
import { pageRoutes } from '../../../../src/studio/pages/routes.ts';
import { sketchesListPage } from '../../../../src/studio/pages/sketches/sketches-list.ts';
import {
  NOW,
  shopDraft,
  TINY,
  tempDrafts,
  writeVersionFiles,
} from '../../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../../helpers/kit/kits.ts';
import { t } from '../../../helpers/translate.ts';

const OPTIONS = JSON.stringify({
  schemaVersion: 1,
  options: [
    {
      id: 'direction',
      label: 'Direction',
      default: 'b',
      values: [
        { id: 'a', label: 'A: Big dial' },
        { id: 'b', label: 'B: Long list' },
      ],
    },
  ],
});

const SKETCHES = 'src/tsx/sections/Sketches.tsx';

function sketch(store: DraftStore, slug: string, title: string, now = NOW, built = true): void {
  createDraft(store, { slug, title, kit: TINY, now });
  writeVersionFiles(store, slug, 1, {
    [SKETCHES]: '',
    'src/json/options.json': OPTIONS,
    ...(built ? { 'build/html/index.html': '<!doctype html>' } : {}),
  });
}

const DEPS = { t, skin: '/* skin */', frame: { port: 5001, key: 'k3y' }, version: '1.10.0' };
const REQUEST = { query: new URLSearchParams(), host: '127.0.0.1:5000', nonce: 'N0nce' };

const list = (store: DraftStore): string => sketchesListPage({ ...DEPS, drafts: store }, REQUEST);

const framesOf = (page: string): string[] =>
  [...page.matchAll(/<iframe [^>]*>/g)].map((match) => match[0]);

test('the route /sketches shows the list', async () => {
  const route = pageRoutes({
    ...DEPS,
    drafts: tempDrafts().store,
    kits: createFolderKitStore(FIXTURE_KITS),
    projectKit: () => 'kitvas-ui',
  }).find((one) => one.id === 'sketches-list');
  assert.ok(route);
  assert.equal(route.path, '/sketches');
  const reply = await route.handle({ params: {}, headers: {}, ...REQUEST });
  const heading = `<h1>${t('studio.sketches.list.title')}</h1>`;
  assert.ok(typeof reply === 'string' && reply.includes(heading));
});

test('only drafts whose latest version is sketches, newest change first', () => {
  const { store } = shopDraft();
  sketch(store, 'older', 'Older', new Date('2097-01-01T00:00:00Z'));
  sketch(store, 'newer', 'Newer', new Date('2098-01-01T00:00:00Z'));
  sketch(store, 'done', 'Done');
  addVersion(store, 'done', NOW);
  store.replaceAll('done', [{ relPath: `v2/${SKETCHES}`, text: null }]);
  const page = list(store);
  const links = [...page.matchAll(/class="sketches-open" href="\/sketches\/([a-z]+)"/g)];
  assert.deepEqual(
    links.map((match) => match[1]),
    ['newer', 'older'],
  );
  assert.ok(page.includes(t('studio.sketches.list.lead')));
  assert.ok(page.includes('<time datetime="2098-01-01T00:00:00.000Z"'));
  assert.ok(page.includes('<a class="k-btn" href="/sketches" aria-current="page">'));
});

test('a card: the default sketch, inert, the count, and Delete but no copy', () => {
  const { store } = tempDrafts();
  sketch(store, 'shop', 'Shop');
  const page = list(store);
  const frames = framesOf(page);
  assert.equal(frames.length, 1);
  assert.match(frames[0] ?? '', /class="sketches-frame"/);
  assert.match(frames[0] ?? '', /loading="lazy" tabindex="-1" aria-hidden="true"/);
  assert.match(frames[0] ?? '', /sandbox="allow-scripts"/);
  assert.doesNotMatch(frames[0] ?? '', /opt-direction/);
  assert.ok(page.includes(t('studio.sketches.list.count', { count: 2 })));
  assert.match(page, /data-trash-delete data-slug="shop" data-title="Shop"/);
  assert.ok(!page.includes('card-copy'));
  assert.ok(page.includes('<div data-library-body>'), 'the script swaps the list');
  assert.match(page, /<script type="module" src="\/assets\/gallery\.js">/);
});

test('a version not built yet has the waiting line and no frame', () => {
  const { store } = tempDrafts();
  sketch(store, 'shop', 'Shop', NOW, false);
  const page = list(store);
  assert.equal(framesOf(page).length, 0);
  assert.ok(page.includes(escapeHtml(t('studio.sketches.waiting'))));
});

test('nothing waits: one line and the way to Drafts', () => {
  const page = list(shopDraft().store);
  assert.ok(page.includes(escapeHtml(t('studio.sketches.list.empty'))));
  assert.ok(
    page.includes(`<a class="k-btn k-btn-line" href="/">${t('studio.sketches.list.toDrafts')}</a>`),
  );
  assert.ok(!page.includes('sketches-tile'));
});

test('a title is text, never markup', () => {
  const { store } = tempDrafts();
  sketch(store, 'evil', '<script>alert(1)</script>');
  const page = list(store);
  assert.ok(page.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!page.includes('<script>alert'));
});
