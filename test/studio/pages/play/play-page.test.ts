import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  addVersion,
  createDraft,
  type DraftStore,
  deleteDraft,
  setLink,
} from '../../../../src/drafts/index.ts';
import { KitvasError } from '../../../../src/shared/index.ts';
import { type PlayPageDeps, playPage } from '../../../../src/studio/pages/play/play-page.ts';
import { NOW, TINY, writeVersionFiles } from '../../../helpers/draft/drafts.ts';
import { BUTTON, flowsOf, LINK, linkedDrafts } from '../../../helpers/studio/flows.ts';
import { t } from '../../../helpers/translate.ts';

const FLOW = { id: 'checkout', name: 'Checkout', start: { draft: 'shop' }, routes: [] };

function play(store: DraftStore, slug: string, query = '', flows = flowsOf(FLOW)): string {
  const deps: PlayPageDeps = {
    drafts: store,
    t,
    skin: '/* skin */',
    frame: { port: 5001, key: 'k3y' },
    flows,
  };
  return playPage(deps, slug, {
    query: new URLSearchParams(query),
    host: '127.0.0.1:5000',
    nonce: 'N0nce',
  });
}

const attributeText = (text: string): string =>
  text
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');

function linksOf(page: string): unknown {
  const raw = /<main class="play" data-play data-links="([^"]*)"/.exec(page)?.[1];
  assert.notEqual(raw, undefined, 'the main carries data-links');
  return JSON.parse(attributeText(raw ?? ''));
}

test('the play page frames the draft and carries each link as an address, with the flow in it', () => {
  const page = play(linkedDrafts(), 'shop', 'flow=checkout');
  assert.deepEqual(linksOf(page), { [BUTTON]: { href: '/play/cart?state=empty&flow=checkout' } });
  assert.match(
    page,
    /<iframe [^>]*data-frame[^>]*data-channel="[^"]+"[^>]*sandbox="allow-scripts"/,
  );
  assert.match(page, /<script type="module" src="\/assets\/play\.js">/);
  assert.match(page, /data-play-close href="\/drafts\/shop"/);
  assert.match(page, /data-play-back/);
  assert.match(page, /role="status" data-play-note/);
});

test('the frame is named by its channel, so Back loads it afresh', () => {
  const page = play(linkedDrafts(), 'shop', 'flow=checkout');
  const frames = [...page.matchAll(/<iframe [^>]*>/g)].map((match) => match[0]);
  assert.equal(frames.length, 1);
  for (const frame of frames) {
    const channel = /data-channel="([^"]+)"/.exec(frame)?.[1];
    assert.ok(channel !== undefined && frame.includes(` name="${channel}"`), frame);
  }
});

test("a link with no state leads to the target's default one, and with no flow carries none", () => {
  const store = linkedDrafts();
  setLink(store, 'shop', LINK, { draft: 'cart' }, NOW);
  const links = linksOf(play(store, 'shop', '', flowsOf())) as Record<string, unknown>;
  assert.deepEqual(links[LINK], { href: '/play/cart?state=filled' });
});

// The owner's report (2026-12-09): with an option picked, Play played the default value.
test('the player shows the option values it was asked for, and its links and restart keep them', () => {
  const store = linkedDrafts();
  writeVersionFiles(store, 'shop', 1, {
    'src/json/options.json': JSON.stringify({
      schemaVersion: 1,
      options: [
        {
          id: 'direction',
          label: 'Direction',
          default: 'a',
          values: [
            { id: 'a', label: 'A' },
            { id: 'e', label: 'E' },
          ],
        },
      ],
    }),
  });
  const page = play(store, 'shop', 'state=filled&flow=checkout&opt-direction=e');
  const src = /<iframe src="([^"]*)"/.exec(page)?.[1] ?? '';
  assert.match(attributeText(src), /\?state=filled&opt-direction=e#/);
  assert.deepEqual(linksOf(page), {
    [BUTTON]: { href: '/play/cart?state=empty&flow=checkout&opt-direction=e' },
  });
  const restart = play(store, 'cart', 'state=empty&flow=checkout&opt-direction=e');
  assert.match(
    restart,
    /data-play-restart href="\/play\/shop\?state=filled&amp;flow=checkout&amp;opt-direction=e"/,
  );
  // A value the version lacks is not shown.
  const unknown = play(store, 'shop', 'opt-direction=z');
  assert.doesNotMatch(/<iframe src="([^"]*)"/.exec(unknown)?.[1] ?? '', /opt-/);
});

// The owner's report (2026-12-10): looking at an older version, Play played the latest.
/** `shop` with both links at version 1; version 2 is built without the first element. */
function twoVersions(): DraftStore {
  const store = linkedDrafts();
  setLink(store, 'shop', LINK, { draft: 'shop' }, NOW);
  addVersion(store, 'shop', NOW);
  writeVersionFiles(store, 'shop', 2, {
    'build/json/ids.json': JSON.stringify({
      schemaVersion: 1,
      ids: { [LINK]: { file: 'src/tsx/sections/Hero.tsx', line: 1, column: 1, tag: 'a' } },
    }),
    'build/html/index.html': '<!doctype html>',
  });
  return store;
}

const frameOf = (page: string): string =>
  attributeText(/<iframe src="([^"]*)"/.exec(page)?.[1] ?? '');

test('the player plays the version it is asked for: its frame, its links and its Close', () => {
  const store = twoVersions();
  const older = play(store, 'shop', 'version=1&flow=checkout');
  assert.match(frameOf(older), /\/v1\//);
  assert.deepEqual(Object.keys(linksOf(older) as object).sort(), [BUTTON, LINK].sort());
  assert.match(older, /data-play-close href="\/drafts\/shop\?version=1"/);
  const latest = play(store, 'shop');
  assert.match(frameOf(latest), /\/v2\//);
  assert.deepEqual(Object.keys(linksOf(latest) as object), [LINK]);
  assert.match(latest, /data-play-close href="\/drafts\/shop"/);
});

test('an unknown version plays the latest', () => {
  const store = twoVersions();
  for (const asked of ['9', 'x', '']) {
    const page = play(store, 'shop', `version=${asked}`);
    assert.match(frameOf(page), /\/v2\//);
    assert.match(page, /data-play-close href="\/drafts\/shop"/);
  }
});

test('a link to this draft keeps the version played, a link to another draft has none', () => {
  const links = linksOf(play(twoVersions(), 'shop', 'version=1&flow=checkout')) as Record<
    string,
    { href: string }
  >;
  assert.match(links[LINK]?.href ?? '', /^\/play\/shop\?state=[^&]+&flow=checkout&version=1$/);
  assert.equal(links[BUTTON]?.href, '/play/cart?state=empty&flow=checkout');
});

test('the play page marks a gone target', () => {
  const store = linkedDrafts();
  deleteDraft(store, 'cart', NOW);
  assert.deepEqual(linksOf(play(store, 'shop', 'flow=checkout')), { [BUTTON]: { gone: true } });
  assert.match(play(store, 'shop'), new RegExp(`data-gone="${t('studio.play.gone')}"`));
});

test('the bar says which step of the flow the screen is, and offers restart only in a flow', () => {
  const store = linkedDrafts();
  const second = play(store, 'cart', 'state=empty&flow=checkout');
  assert.ok(second.includes(t('studio.play.step', { step: 2, count: 2 })));
  assert.ok(second.includes('Checkout'));
  assert.match(second, /data-play-restart href="\/play\/shop\?state=filled&amp;flow=checkout"/);
  const alone = play(store, 'cart', 'state=empty', flowsOf());
  assert.ok(!alone.includes('data-play-restart'));
  assert.ok(!alone.includes('data-routes'));
  assert.ok(!alone.includes('Step '));
});

test('with no flow asked, the first flow that holds the draft is played', () => {
  const page = play(linkedDrafts(), 'cart', 'state=empty');
  assert.ok(page.includes(t('studio.play.step', { step: 2, count: 2 })));
  assert.match(page, /data-play-restart href="\/play\/shop\?state=filled&amp;flow=checkout"/);
});

const routed = flowsOf({
  ...FLOW,
  routes: [
    { path: '/cart', to: { draft: 'cart' } },
    { path: '/cart/empty', to: { draft: 'cart', state: 'empty' } },
    { path: '/old', to: { draft: 'away' } },
  ],
});

test("the page carries the flow's routes as player addresses, a gone screen marked", () => {
  const page = play(linkedDrafts(), 'shop', '', routed);
  const raw = / data-routes="([^"]*)"/.exec(page)?.[1];
  assert.deepEqual(JSON.parse(attributeText(raw ?? 'null')), [
    { path: '/cart', href: '/play/cart?state=filled&flow=checkout' },
    { path: '/cart/empty', href: '/play/cart?state=empty&flow=checkout' },
    { path: '/old', gone: true },
  ]);
  assert.match(page, /data-missing="No screen has the address \{address\}\."/);
});

test("the bar shows the screen's address: the one of this state, else the one with no state", () => {
  const address = (query: string) =>
    /<span class="play-address[^"]*">([^<]*)</.exec(
      play(linkedDrafts(), 'cart', query, routed),
    )?.[1] ?? null;
  assert.equal(address('state=empty'), '/cart/empty');
  assert.equal(address('state=filled'), '/cart');
  assert.doesNotMatch(play(linkedDrafts(), 'shop', '', routed), /play-address/);
});

test('a screen that is not in the flow shows no step', () => {
  const page = play(linkedDrafts(), 'cart', 'state=filled&flow=checkout');
  assert.ok(!page.includes('Step '));
});

test('a version that is not built shows a waiting note in place of the frame', () => {
  const store = linkedDrafts();
  createDraft(store, { slug: 'blank', title: 'Blank', kit: TINY, now: NOW });
  const page = play(store, 'blank');
  assert.ok(page.includes(t('studio.play.waiting')));
  assert.ok(!page.includes('<iframe'));
});

test('a missing draft and a craft draft are not found', () => {
  const store = linkedDrafts();
  const notFound = (error: unknown): boolean =>
    error instanceof KitvasError && error.code === 'DRAFT_NOT_FOUND';
  assert.throws(() => play(store, 'nothing'), notFound);
  assert.throws(() => play(store, 'chip'), notFound);
});
