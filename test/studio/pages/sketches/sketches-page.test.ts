import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addVersion, createDraft, type DraftStore } from '../../../../src/drafts/index.ts';
import { createFolderKitStore } from '../../../../src/kit/adapters/folder-store.ts';
import { KitvasError } from '../../../../src/shared/index.ts';
import { escapeHtml } from '../../../../src/studio/pages/html.ts';
import { pageRoutes } from '../../../../src/studio/pages/routes.ts';
import { sketchesPage } from '../../../../src/studio/pages/sketches/sketches-page.ts';
import { NOW, shopDraft, TINY, writeVersionFiles } from '../../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../../helpers/kit/kits.ts';
import { flowDrafts } from '../../../helpers/studio/flows.ts';
import { t } from '../../../helpers/translate.ts';

const OPTIONS = JSON.stringify({
  schemaVersion: 1,
  options: [
    {
      id: 'direction',
      label: 'Direction',
      default: 'a',
      values: [
        { id: 'a', label: 'A: Big dial' },
        { id: 'b', label: 'B: Long list' },
        { id: 'c', label: 'C: Split' },
      ],
    },
  ],
});

const SKETCHES = 'src/tsx/sections/Sketches.tsx';

/** `shop` at version 1 with three sketches, built. */
function sketched(): DraftStore {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, {
    [SKETCHES]: '',
    'src/json/options.json': OPTIONS,
    'build/html/index.html': '<!doctype html>',
  });
  return store;
}

const DEPS = { t, skin: '/* skin */', frame: { port: 5001, key: 'k3y' } };
const asked = (query: string) => ({
  query: new URLSearchParams(query),
  host: '127.0.0.1:5000',
  nonce: 'N0nce',
});

const answer = (store: DraftStore, slug = 'shop', query = '') =>
  sketchesPage({ ...DEPS, drafts: store }, slug, asked(query));

/** The page's HTML; a redirect fails the test. */
function sketches(store: DraftStore, slug = 'shop', query = ''): string {
  const page = answer(store, slug, query);
  assert.ok(typeof page === 'string', 'a page, not a redirect');
  return page;
}

/** What a page route answers for `shop`. */
async function reply(store: DraftStore, id: 'draft' | 'sketches', query: string) {
  const routes = pageRoutes({
    ...DEPS,
    drafts: store,
    kits: createFolderKitStore(FIXTURE_KITS),
    version: '1.10.0',
    projectKit: () => 'kitvas-ui',
  });
  const route = routes.find((candidate) => candidate.id === id);
  assert.ok(route);
  return route.handle({ params: { slug: 'shop' }, headers: {}, ...asked(query) });
}

/** Where a page route leads, or `null` for a page it shows. */
async function redirect(
  store: DraftStore,
  id: 'draft' | 'sketches',
  query: string,
): Promise<string | null> {
  const page = await reply(store, id, query);
  if (typeof page === 'string' || page.status !== 303) return null;
  return page.headers?.location ?? null;
}

const framesOf = (page: string): string[] =>
  [...page.matchAll(/<iframe [^>]*>/g)].map((match) => match[0]);

test('all view: one inert lazy miniature per sketch, each with its link and button', () => {
  const page = sketches(sketched());
  const frames = framesOf(page);
  assert.equal(frames.length, 3);
  for (const frame of frames) {
    assert.match(frame, /loading="lazy"/);
    assert.match(frame, /sandbox="allow-scripts"/);
    assert.match(frame, /referrerpolicy="no-referrer"/);
    assert.match(frame, /tabindex="-1"/);
    assert.match(frame, /aria-hidden="true"/);
    assert.match(frame, /title="[^"]+"/);
    assert.match(frame, /name="[^"]+"/);
  }
  // The default value needs no choice in its address; another one names it.
  assert.doesNotMatch(frames[0] ?? '', /opt-/);
  assert.match(frames[1] ?? '', /opt-direction=b/);
  assert.equal(new Set(frames.map((frame) => /name="([^"]+)"/.exec(frame)?.[1])).size, 3);
  assert.match(page, /href="\/sketches\/shop\?show=b"/);
  assert.equal([...page.matchAll(/data-sketch-choose/g)].length, 3);
  assert.ok(page.includes(t('studio.sketches.lead', { count: 3 })));
  assert.match(page, /role="status" data-sketch-note/);
  assert.match(page, /<script type="module" src="\/assets\/sketches\.js">/);
  assert.match(page, /class="k-bar"/);
});

test('each button carries its note for the AI tool, with value and version', () => {
  const page = sketches(sketched());
  const note = t('studio.sketches.note', {
    label: 'B: Long list',
    option: 'direction',
    value: 'b',
    version: 1,
  });
  assert.ok(page.includes(`data-text-note="${note}"`));
  const keep = t('studio.sketches.noteKeep', {
    label: 'B: Long list',
    option: 'direction',
    value: 'b',
    version: 1,
  });
  assert.ok(page.includes(`data-text-note-keep="${keep}"`));
});

test('the question before a pick: its title on each button, the rest once on main', () => {
  const page = sketches(sketched());
  const title = escapeHtml(t('studio.sketches.confirm.title', { label: 'B: Long list' }));
  assert.ok(page.includes(`data-text-confirm="${title}"`));
  const body = escapeHtml(t('studio.sketches.confirm.body'));
  assert.equal(page.split(`data-text-confirm-body="${body}"`).length, 2);
  assert.equal(page.split(`data-text-keep="${t('studio.sketches.confirm.keep')}"`).length, 2);
  assert.equal(page.split(`data-text-cancel="${t('studio.trash.cancel')}"`).length, 2);
});

test('both views stand under the Sketches tab', () => {
  const current = `<a class="k-btn" href="/sketches" aria-current="page">`;
  assert.ok(sketches(sketched()).includes(current));
});

test('one view: the sketch alone, its step, and the neighbours', () => {
  const page = sketches(sketched(), 'shop', 'show=b');
  const frames = framesOf(page);
  assert.equal(frames.length, 1);
  assert.match(frames[0] ?? '', /opt-direction=b/);
  assert.doesNotMatch(frames[0] ?? '', /tabindex|aria-hidden|loading=/);
  assert.match(page, /<body class="screen">/);
  assert.ok(page.includes(t('studio.sketches.step', { step: 2, count: 3 })));
  assert.match(page, /href="\/sketches\/shop\?show=a"/);
  assert.match(page, /href="\/sketches\/shop\?show=c"/);
  assert.match(page, /href="\/sketches\/shop"/);
});

test('one view: no previous on the first and no next on the last', () => {
  const store = sketched();
  const previous = `aria-label="${t('studio.sketches.previous')}"`;
  const next = `aria-label="${t('studio.sketches.next')}"`;
  const first = sketches(store, 'shop', 'show=a');
  assert.ok(!first.includes(previous) && first.includes(next));
  const last = sketches(store, 'shop', 'show=c');
  assert.ok(last.includes(previous) && !last.includes(next));
});

test('an id that is no value shows all', () => {
  assert.equal(framesOf(sketches(sketched(), 'shop', 'show=z')).length, 3);
});

/** `sketched` with a finished version 2: it keeps the option, not the sketches' section. */
function picked(): DraftStore {
  const store = sketched();
  addVersion(store, 'shop', NOW);
  store.replaceAll('shop', [{ relPath: `v2/${SKETCHES}`, text: null }]);
  return store;
}

test('an older version of sketches keeps its number and offers the draft', () => {
  const store = picked();
  const toDraft = /href="\/drafts\/shop"/;
  const all = sketches(store, 'shop', 'version=1');
  assert.match(all, /href="\/sketches\/shop\?show=b&amp;version=1"/);
  assert.match(all, toDraft);
  const one = sketches(store, 'shop', 'version=1&show=b');
  assert.match(one, /href="\/sketches\/shop\?version=1"/);
  assert.match(one, toDraft);
  // The latest version has no such link.
  assert.doesNotMatch(sketches(sketched()), toDraft);
});

test('the draft page and the sketches page lead to each other, never both ways at once', async () => {
  for (const store of [sketched(), picked(), shopDraft().store]) {
    for (const query of ['', 'version=1', 'version=2', 'version=9', 'show=b&width=390']) {
      const toSketches = await redirect(store, 'draft', query);
      const toDraft = await redirect(store, 'sketches', query);
      // Exactly one of the two shows a page.
      assert.equal(toSketches === null, toDraft !== null, query);
      const target = toSketches ?? toDraft ?? '';
      const [path = '', kept = ''] = target.split('?');
      const back = path.startsWith('/sketches/') ? 'sketches' : 'draft';
      assert.equal(await redirect(store, back, kept), null, `${query} to ${target}`);
    }
  }
});

test('the version menu says which version is sketches, since it leads to them', async () => {
  const page = await reply(picked(), 'draft', '');
  assert.ok(typeof page === 'string');
  const menu = /data-shell="version">.*?<\/details>/.exec(page)?.[0] ?? '';
  const tags = [...menu.matchAll(/<span>(Version \d)<\/span><span class="k-meta">([^<]+)</g)];
  assert.deepEqual(
    tags.map(([, name, tag]) => [name, tag]),
    [
      ['Version 2', t('studio.edit.shell.latest')],
      ['Version 1', t('studio.edit.shell.sketches')],
    ],
  );
});

test('a redirect keeps only a version the address named', async () => {
  assert.equal(await redirect(sketched(), 'draft', 'width=390'), '/sketches/shop');
  assert.equal(await redirect(picked(), 'draft', 'version=1&x=2'), '/sketches/shop?version=1');
  assert.equal(await redirect(picked(), 'sketches', 'show=b'), '/drafts/shop');
  assert.equal(await redirect(picked(), 'sketches', 'version=2'), '/drafts/shop?version=2');
});

test("a finished page's option direction is no sketch", async () => {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, { 'src/json/options.json': OPTIONS });
  assert.equal(await redirect(store, 'draft', ''), null);
  assert.equal(await redirect(store, 'sketches', ''), '/drafts/shop');
});

test('a version not built yet says so, with no frame', () => {
  const { store } = shopDraft();
  createDraft(store, { slug: 'blank', title: 'Blank', kit: TINY, now: NOW });
  writeVersionFiles(store, 'blank', 1, { [SKETCHES]: '', 'src/json/options.json': OPTIONS });
  const waiting = sketches(store, 'blank');
  assert.ok(waiting.includes(t('studio.sketches.waiting')));
  assert.equal(framesOf(waiting).length, 0);
});

test('a missing draft and a craft draft are not found', () => {
  const store = flowDrafts();
  const notFound = (error: unknown): boolean =>
    error instanceof KitvasError && error.code === 'DRAFT_NOT_FOUND';
  assert.throws(() => answer(store, 'nothing'), notFound);
  assert.throws(() => answer(store, 'chip'), notFound);
});
