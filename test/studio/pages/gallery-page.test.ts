import assert from 'node:assert/strict';
import { readdirSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import type { ChecksFile } from '../../../src/checks/index.ts';
import {
  addVersion,
  createDraft,
  type DraftStore,
  deleteDraft,
  serializeJson,
} from '../../../src/drafts/index.ts';
import { createFolderKitStore } from '../../../src/kit/adapters/folder-store.ts';
import type { KitStore } from '../../../src/kit/index.ts';
import type { FlowsFile } from '../../../src/shared/index.ts';
import { galleryPage } from '../../../src/studio/pages/gallery.ts';
import { escapeHtml } from '../../../src/studio/pages/html.ts';
import { NOW, shopDraft, TINY, tempDrafts } from '../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../helpers/kit/kits.ts';
import { checksOf, finding } from '../../helpers/studio/findings.ts';
import { t } from '../../helpers/translate.ts';

type Options = { query?: string; kit?: string; now?: Date; kits?: KitStore; flows?: FlowsFile };

/** The home page of a store, with a clock, a version and a project kit of its own. */
function home(store: DraftStore, options: Options = {}): string {
  const { query = '', kit = 'tiny', now = NOW } = options;
  const { kits = createFolderKitStore(FIXTURE_KITS) } = options;
  return galleryPage(
    {
      drafts: store,
      kits,
      t,
      skin: '/* skin */',
      frame: { port: 5001, key: 'k3y' },
      version: '1.10.0',
      projectKit: () => kit,
      flows: () => options.flows ?? { schemaVersion: 1, flows: [] },
      now: () => now,
    },
    { query: new URLSearchParams(query), host: '127.0.0.1:5000', nonce: 'N0nce' },
  );
}

const build = (store: DraftStore, slug = 'shop'): void =>
  store.writeText(slug, 'v1/build/html/index.html', '<!doctype html>');

const check = (store: DraftStore, file: ChecksFile): void =>
  store.writeText(file.slug, `v${file.version}/build/json/checks.json`, serializeJson(file));

/** A card picture written into a version, as the full check would leave it. */
const picture = (store: DraftStore, slug = 'shop', version = 1): void =>
  store.writeText(slug, `v${version}/build/shots/card.webp`, 'RIFF');

/** The page's main element, so the hidden paused view's own heading is not counted. */
const mainOf = (text: string): string => /<main[\s\S]*<\/main>/.exec(text)?.[0] ?? '';

/** Where `needle` stands in `text`; the test fails when it is not there. */
function at(text: string, needle: string): number {
  const index = text.indexOf(needle);
  assert.ok(index >= 0, `${needle} is on the page`);
  return index;
}

test('a card is a link, a picture, the version and a tag only when something is wrong', () => {
  const { store } = shopDraft();
  createDraft(store, { slug: 'evil', title: '<script>alert(1)</script>', kit: TINY, now: NOW });
  let text = home(store);
  assert.ok(text.includes('<main class="k-page start library">'));
  assert.ok(
    text.includes('<h3 title="Shop"><a class="gallery-name" href="/drafts/shop">Shop</a></h3>'),
  );
  assert.ok(text.includes('<span class="card-version">v1</span>'));
  assert.ok(!text.includes('card-tag'), '"not built" is not said');
  assert.ok(text.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!text.includes('<script>alert'));
  assert.ok(!text.includes('<iframe'));
  build(store);
  picture(store);
  text = home(store);
  assert.match(
    text,
    /<div class="gallery-thumb"><img class="gallery-picture" src="http:\/\/127\.0\.0\.1:5001\/f\/k3y\/shop\/v1\/shots\/card\.webp\?t=\d+" alt="" width="640" height="525" loading="lazy" decoding="async"><\/div>/,
  );
  assert.ok(!text.includes('card-tag'), '"not checked" is not said');
  check(store, checksOf([finding()]));
  assert.ok(home(store).includes('<span class="card-tag">1 to fix</span></div>'));
  assert.ok(!/ style="/.test(text), 'no style attribute');
});

test('a draft whose latest version is sketches is not here, until a page follows them', () => {
  const { store } = shopDraft();
  createDraft(store, { slug: 'idea', title: 'Idea', kit: TINY, now: NOW });
  const sketches = 'v1/src/tsx/sections/Sketches.tsx';
  store.writeText('idea', sketches, '');
  store.writeText(
    'idea',
    'v1/src/json/options.json',
    JSON.stringify({
      schemaVersion: 1,
      options: [
        {
          id: 'direction',
          label: 'Direction',
          default: 'a',
          values: [
            { id: 'a', label: 'A' },
            { id: 'b', label: 'B' },
          ],
        },
      ],
    }),
  );
  let text = home(store);
  assert.ok(!text.includes('href="/drafts/idea"'));
  assert.ok(text.includes(side('/', 'All drafts', 1, ' aria-current="true"')));
  addVersion(store, 'idea', NOW);
  store.replaceAll('idea', [{ relPath: 'v2/src/tsx/sections/Sketches.tsx', text: null }]);
  text = home(store);
  assert.ok(text.includes('href="/drafts/idea"'));
  assert.ok(text.includes(side('/', 'All drafts', 2, ' aria-current="true"')));
});

test('the library has one h1, "Drafts", and no block', () => {
  const { store } = shopDraft();
  const text = home(store);
  assert.equal(mainOf(text).match(/<h1/g)?.length, 1);
  assert.ok(text.includes(`<h1>${escapeHtml(t('studio.page.title'))}</h1>`));
  assert.ok(!text.includes('start-block'));
});

test('the first run has the four commands of the start switch and names the kit', () => {
  const empty = home(tempDrafts().store);
  for (const command of [
    '/kitvas:compose a pricing page with three plans',
    '/kitvas:rework https://your-app.example/billing',
    '/kitvas:craft a date range picker',
    '/kitvas:learn',
  ]) {
    assert.ok(empty.includes(`<code>${command}</code>`), command);
  }
  assert.ok(empty.includes('<section class="start-block k-inverse">'));
  assert.equal(empty.match(/class="start-choice"/g)?.length, 4);
  assert.ok(empty.includes('<div class="start-choice" data-panel="compose" data-on>'));
  assert.ok(empty.includes('data-copy'), 'each command has a copy button');
  assert.ok(empty.includes('href="/kit" title="Tiny">Kit Tiny</a>'));
});

test('a kit that does not load is named by its id, and no draft says so', () => {
  const text = home(tempDrafts().store, { kit: 'nope' });
  assert.ok(text.includes('>Kit nope</a>'));
  assert.ok(text.includes('<span>No drafts yet</span>'));
});

test('cards come newest change first, each with a time element that holds the exact time', () => {
  const { store } = tempDrafts();
  const dates = {
    'a-old': new Date('2097-06-15T12:00:00Z'),
    'b-mid': new Date('2098-06-15T12:00:00Z'),
    'c-new': new Date('2099-01-01T00:00:00Z'),
  };
  for (const [slug, now] of Object.entries(dates)) {
    createDraft(store, { slug, title: slug, kit: TINY, now });
  }
  const text = home(store, { now: new Date('2099-01-01T00:12:00Z') });
  assert.ok(at(text, 'href="/drafts/c-new"') < at(text, 'href="/drafts/b-mid"'));
  assert.ok(at(text, 'href="/drafts/b-mid"') < at(text, 'href="/drafts/a-old"'));
  assert.ok(
    text.includes(
      '<time datetime="2099-01-01T00:00:00.000Z" title="2099-01-01 00:00 UTC">12 minutes ago</time>',
    ),
  );
  assert.ok(text.includes('<time datetime="2098-06-15T12:00:00.000Z"'));
});

test('a draft that cannot be read has no link or time, still renders, and comes last', () => {
  const { store } = shopDraft();
  store.writeText('aaa-bad', 'draft.json', '{ "schemaVersion": 2 }');
  const text = home(store);
  const heading = '<h3 title="aaa-bad">aaa-bad</h3>';
  assert.ok(text.includes('<span class="card-tag">Cannot be read</span>'));
  assert.ok(at(text, 'href="/drafts/shop"') < at(text, heading));
  const bad = text.slice(at(text, heading));
  assert.ok(!bad.slice(0, bad.indexOf('</li>')).includes('<time'));
});

test('a draft whose time cannot be read still renders, and comes last', () => {
  const { store } = tempDrafts();
  createDraft(store, {
    slug: 'fine',
    title: 'Fine',
    kit: TINY,
    now: new Date('2098-01-01T00:00:00Z'),
  });
  createDraft(store, {
    slug: 'zzz',
    title: 'Zzz',
    kit: TINY,
    now: new Date('2099-01-01T00:00:00Z'),
  });
  const refusing: DraftStore = {
    ...store,
    modifiedAt: (slug, relPath) => {
      if (slug === 'zzz') throw new Error('the disk said no');
      return store.modifiedAt(slug, relPath);
    },
  };
  const text = home(refusing);
  assert.ok(text.includes('href="/drafts/zzz"'), 'the draft is still a card');
  assert.ok(at(text, 'href="/drafts/fine"') < at(text, 'href="/drafts/zzz"'));
});

test('the first run is the block and the first steps, with no left side', () => {
  const text = home(tempDrafts().store);
  assert.ok(text.includes('<main class="k-page start">'));
  const steps = /<ol class="start-steps">([\s\S]*?)<\/ol>/.exec(text)?.[1] ?? '';
  assert.equal(steps.match(/<li>/g)?.length, 3);
  for (const title of ['Ask for a screen', 'See what is off', 'Change it here']) {
    assert.ok(steps.includes(`<h3>${title}</h3>`), title);
  }
  assert.ok(text.includes('<h2>How it goes</h2>'));
  assert.ok(!text.includes('lib-side'));
  assert.ok(!text.includes('k-empty'));
});

test('with only deleted drafts the library stands, its body the first steps', () => {
  const { store } = shopDraft();
  deleteDraft(store, 'shop', NOW);
  const text = home(store);
  assert.ok(text.includes('<main class="k-page start library">'));
  assert.ok(!text.includes('start-block'));
  assert.ok(text.includes('<h2>How it goes</h2>'));
  assert.ok(text.includes('href="/?show=deleted"'));
});

test('the foot line holds the version, the address and the three small pages', () => {
  const text = home(shopDraft().store);
  const foot = /<footer class="start-foot">([\s\S]*?)<\/footer>/.exec(text)?.[1] ?? '';
  assert.ok(foot.includes('<span>kitvas 1.10.0</span>'));
  assert.ok(foot.includes('<span>Studio at 127.0.0.1:5000</span>'));
  assert.ok(foot.includes('<a href="/guide">Guide</a>'));
  assert.ok(foot.includes('<a href="/shortcuts">Shortcuts</a>'));
  assert.ok(foot.includes('<a href="/doctor">Doctor report</a>'));
});

test('the attention view shows what has something wrong, and says so when nothing has', () => {
  const { store } = shopDraft();
  createDraft(store, { slug: 'calm', title: 'Calm', kit: TINY, now: NOW });
  build(store);
  build(store, 'calm');
  check(store, checksOf([finding()]));
  check(store, checksOf([finding({ severity: 'review' })], { slug: 'calm' }));
  assert.ok(!home(store).includes('to review'), 'only what is wrong is said');
  const attention = home(store, { query: 'show=attention' });
  assert.ok(attention.includes('href="/drafts/shop"'));
  assert.ok(!attention.includes('href="/drafts/calm"'));
  check(store, checksOf([]));
  const calm = home(store, { query: 'show=attention' });
  assert.ok(calm.includes(escapeHtml(t('studio.gallery.calm'))));
});

const GHOST = { id: 'ghost', version: '2.1.0', hash: 'b'.repeat(64) };

/** A project with a draft of the project's kit (`shop`, newest) and one of a kit that is gone. */
function twoKits(): DraftStore {
  const { store, root } = tempDrafts();
  createDraft(store, { slug: 'shop', title: 'Shop', kit: TINY, now: NOW });
  const old = new Date('2026-11-01T00:00:00Z');
  createDraft(store, { slug: 'old-ghost', title: 'Old ghost', kit: GHOST, now: old });
  // A draft's change time is also its newest source file's, so the old draft's files are made old.
  const src = join(root, 'old-ghost', 'v1', 'src');
  for (const entry of readdirSync(src, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) utimesSync(join(entry.parentPath, entry.name), old, old);
  }
  return store;
}

/** One link of the left side. */
const side = (href: string, label: string, count: number, marks = ''): string =>
  `<a class="lib-link" href="${href}"${marks}><span class="k-clip">${label}</span><span class="k-meta">${count}</span></a>`;

test('the drafts stand in groups by when they changed, or by name in one grid', () => {
  const { store } = tempDrafts();
  const old = new Date('2097-06-15T12:00:00Z');
  const now = new Date('2099-01-01T12:00:00Z');
  createDraft(store, { slug: 'b-old', title: 'B old', kit: TINY, now: old });
  createDraft(store, { slug: 'c-new', title: 'C new', kit: TINY, now });
  const text = home(store, { now });
  assert.ok(text.includes('<h2 id="group-today">Today<span class="k-count">1</span></h2>'));
  assert.ok(text.includes('<h2 id="group-earlier">Earlier<span class="k-count">1</span></h2>'));
  assert.ok(!text.includes('group-yesterday'), 'an empty group is left out');
  assert.ok(text.includes('href="/?sort=name">Name</a>'));
  const named = home(store, { now, query: 'sort=name' });
  assert.ok(!named.includes('lib-group'));
  assert.ok(named.includes('<ul class="lib-grid" role="list">'));
  assert.ok(at(named, 'href="/drafts/b-old"') < at(named, 'href="/drafts/c-new"'));
  assert.ok(
    named.includes('<a class="k-menu-item" href="/?sort=name" aria-current="true">Name</a>'),
  );
});

test('the start page holds no iframe', () => {
  const { store } = shopDraft();
  build(store);
  picture(store);
  assert.doesNotMatch(home(store), /<iframe/);
});

test('a checked latest version shows its picture, lazily, with its time in the address', () => {
  const { store } = shopDraft();
  build(store);
  picture(store);
  assert.match(
    home(store),
    /<img class="gallery-picture" src="http:\/\/[^"]+\/f\/[^/]+\/shop\/v1\/shots\/card\.webp\?t=\d+" alt="" width="640" height="525" loading="lazy" decoding="async">/,
  );
});

test("a version with no picture shows the placeholder, and an older version's picture is never used", () => {
  const { store } = shopDraft();
  build(store);
  picture(store);
  const none =
    '<div class="gallery-thumb" data-empty><p class="gallery-nopicture k-quiet">No picture yet: it comes with the next check.</p></div>';
  assert.ok(!home(store).includes(none));
  addVersion(store, 'shop', NOW);
  store.writeText('shop', 'v2/build/html/index.html', '<!doctype html>');
  const text = home(store);
  assert.ok(text.includes(none), 'v2 has no picture');
  assert.doesNotMatch(text, /gallery-picture/);
});

test('a draft that cannot be read shows an empty box with no words, and no kit link', () => {
  const { store } = shopDraft();
  store.writeText('aaa-bad', 'draft.json', '{ "schemaVersion": 2 }');
  const text = home(store);
  assert.ok(
    text.includes(
      '<div class="gallery-thumb" data-empty><span class="card-tag">Cannot be read</span></div>',
    ),
  );
  const bad = text.slice(at(text, '<h3 title="aaa-bad">'));
  assert.ok(!bad.slice(0, bad.indexOf('</li>')).includes('gallery-kit'));
});

test('each card names its kit as a link to that kit', () => {
  const { store } = shopDraft();
  assert.ok(
    home(store).includes(
      '<a class="gallery-kit" href="/?kit=tiny" title="Show the drafts made with Tiny">Tiny</a>',
    ),
  );
});

/** Three drafts of the project's kit (two screens, one craft) and a screen of a kit that is gone. */
function mixed(): DraftStore {
  const store = twoKits();
  createDraft(store, { slug: 'calm', title: 'Calm', kit: TINY, now: NOW });
  createDraft(store, {
    slug: 'mark',
    title: 'Mark',
    kit: TINY,
    now: NOW,
    kind: 'craft',
    craft: { subject: 'logo', name: 'Mark', description: 'A mark.' },
  });
  // Built and not checked: nothing is wrong. The two others are not built.
  build(store, 'calm');
  build(store, 'mark');
  return store;
}

test('the side counts every draft beside a view, and marks the plain one', () => {
  const text = home(mixed());
  assert.ok(text.includes(side('/', 'All drafts', 4, ' aria-current="true"')));
  assert.ok(text.includes(side('/?show=attention', 'Needs attention', 2)));
  assert.ok(text.includes(side('/?kind=screen', 'Screens', 3)));
  assert.ok(text.includes(side('/?kind=craft', 'Crafts', 1)));
  assert.ok(!text.includes('Reworks'), 'a type no draft has is left out');
  assert.ok(text.includes(side('/?kit=tiny', 'Tiny', 3)));
  assert.ok(text.includes(side('/?kit=ghost', 'ghost', 1, ' title="Not in this project"')));
});

test('with a type and a kit chosen each counts over the other, and the chosen leads back', () => {
  const text = home(mixed(), { query: 'kind=screen&kit=tiny' });
  const every = (note: string): string => ` aria-current="true" title="${note}"`;
  assert.ok(text.includes(side('/?kit=tiny', 'Screens', 2, every('Show every type'))));
  // The html template writes `&` in an attribute as `&amp;`.
  assert.ok(text.includes(side('/?kind=craft&amp;kit=tiny', 'Crafts', 1)));
  assert.ok(text.includes(side('/?kind=screen', 'Tiny', 2, every('Show every kit'))));
  assert.ok(
    text.includes(side('/?kind=screen&amp;kit=ghost', 'ghost', 1, ' title="Not in this project"')),
  );
  assert.ok(text.includes(side('/', 'All drafts', 4)), 'not current with a filter');
  assert.ok(!text.includes('href="/drafts/mark"'));
  assert.ok(!text.includes('href="/drafts/old-ghost"'));
});

test('type and kit links keep "needs attention", and one that would show nothing is left out', () => {
  const text = home(mixed(), { query: 'show=attention&kit=tiny' });
  assert.ok(text.includes(side('/?show=attention&amp;kind=screen&amp;kit=tiny', 'Screens', 1)));
  assert.ok(!text.includes('Crafts'));
  assert.ok(text.includes(side('/?show=attention', 'Needs attention', 2, ' aria-current="true"')));
  assert.ok(text.includes(side('/', 'All drafts', 4)), 'a view drops the kit');
});

test('one kit and one type only: the side has neither group', () => {
  const { store } = shopDraft();
  createDraft(store, { slug: 'second', title: 'Second', kit: TINY, now: NOW });
  const text = home(store);
  assert.ok(!text.includes('lib-nav-title'));
});

test('a kit that no draft names shows every draft', () => {
  const text = home(twoKits(), { query: 'kit=nobody' });
  assert.ok(text.includes('href="/drafts/shop"') && text.includes('href="/drafts/old-ghost"'));
  assert.ok(text.includes(side('/', 'All drafts', 2, ' aria-current="true"')));
});

test("a kit that is gone is named by its id on the card, with the note as the link's title", () => {
  assert.ok(
    home(twoKits()).includes(
      '<a class="gallery-kit" href="/?kit=ghost" title="Not in this project">ghost</a>',
    ),
  );
});

test('the search field has its label, and a card carries the words the search reads', () => {
  const text = home(shopDraft().store);
  assert.ok(text.includes('<input class="k-field" type="search" data-library-search'));
  assert.ok(text.includes('aria-label="Search drafts"'));
  const words = 'Shop shop Tiny tiny screen Screen';
  assert.ok(text.includes(`<li class="gallery-card" data-search="${words}">`));
  const none = '<p class="k-quiet" data-search-empty hidden>No draft matches your search.</p>';
  assert.ok(text.includes(none));
});

test('one page reads each kit and each draft.json once, and no states.json', () => {
  const store = twoKits();
  createDraft(store, { slug: 'second', title: 'Second', kit: TINY, now: NOW });
  build(store);
  const files: string[] = [];
  const drafts: DraftStore = {
    ...store,
    readJson: (slug, relPath) => {
      files.push(`${slug}/${relPath}`);
      return store.readJson(slug, relPath);
    },
  };
  const folder = createFolderKitStore(FIXTURE_KITS);
  const read: string[] = [];
  const kits: KitStore = {
    ...folder,
    read: (id) => {
      read.push(id);
      return folder.read(id);
    },
  };
  home(drafts, { kits, query: 'kit=tiny' });
  assert.deepEqual(read.sort(), ['ghost', 'tiny']);
  assert.deepEqual(files.filter((file) => file.endsWith('/draft.json')).sort(), [
    'old-ghost/draft.json',
    'second/draft.json',
    'shop/draft.json',
  ]);
  assert.ok(!files.some((file) => file.endsWith('states.json')));
});

test('a flows view holds the flow cards only, and only it reads the screens of a flow', () => {
  const { store } = shopDraft();
  const flows: FlowsFile = {
    schemaVersion: 1,
    flows: [{ id: 'buy', name: 'Buy a bike', start: { draft: 'shop' }, routes: [] }],
  };
  const read: string[] = [];
  const counted: DraftStore = {
    ...store,
    readText: (slug, relPath) => {
      read.push(relPath);
      return store.readText(slug, relPath);
    },
    readJson: (slug, relPath) => {
      read.push(relPath);
      return store.readJson(slug, relPath);
    },
  };
  const all = home(counted, { flows });
  assert.ok(all.includes(side('/?show=flows', 'Flows', 1)));
  assert.ok(!all.includes('Buy a bike'));
  assert.ok(!read.includes('links.json'));
  const view = home(counted, { flows, query: 'show=flows' });
  assert.ok(read.includes('links.json'));
  assert.ok(view.includes(side('/?show=flows', 'Flows', 1, ' aria-current="true"')));
  assert.ok(view.includes('<li class="gallery-card" data-search="Buy a bike">'));
  assert.ok(view.includes('href="/play/shop?flow=buy"'));
  assert.ok(!view.includes('href="/drafts/shop"'));
  assert.ok(!view.includes('lib-group'));
  assert.ok(!home(store, { query: 'show=flows' }).includes('show=flows'), 'no flows, no view');
});

test('the search is there with a library, on every view, and not on the first run', () => {
  assert.ok(!home(tempDrafts().store).includes('data-library-search'));
  const { store } = shopDraft();
  createDraft(store, { slug: 'gone', title: 'Gone', kit: TINY, now: NOW });
  deleteDraft(store, 'gone', NOW);
  assert.ok(home(store).includes('data-library-search'));
  const deleted = home(store, { query: 'show=deleted' });
  assert.ok(deleted.includes('data-library-search'));
  assert.ok(deleted.includes('data-search="Gone gone"'));
});

test('New draft opens the start switch in a popover', () => {
  const text = home(shopDraft().store);
  const menu = /<details class="bar-menu lib-menu lib-new">[\s\S]*?<\/details>/.exec(text)?.[0];
  assert.ok(menu?.includes('<summary class="k-btn k-btn-primary">'));
  assert.ok(menu?.includes('New draft</summary>'));
  assert.ok(menu?.includes('data-start'));
  assert.equal(menu?.match(/class="start-choice"/g)?.length, 4);
});
