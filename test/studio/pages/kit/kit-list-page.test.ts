import assert from 'node:assert/strict';
import { utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createDraft, type DraftStore } from '../../../../src/drafts/index.ts';
import { createFolderKitStore } from '../../../../src/kit/adapters/folder-store.ts';
import type { KitStore } from '../../../../src/kit/index.ts';
import { kitListPage } from '../../../../src/studio/pages/kit/kit-list-page.ts';
import { NOW, TINY, tempDrafts } from '../../../helpers/draft/drafts.ts';
import { copyKit, FIXTURE_KITS, tinyKitJson } from '../../../helpers/kit/kits.ts';
import { t } from '../../../helpers/translate.ts';

type Options = { query?: string; projectKit?: string; kits?: KitStore; drafts?: DraftStore };

function list(options: Options = {}): string {
  const {
    query = '',
    projectKit = 'tiny',
    kits = createFolderKitStore(FIXTURE_KITS),
    drafts = tempDrafts().store,
  } = options;
  return kitListPage(
    {
      drafts,
      kits,
      t,
      skin: '/* skin */',
      frame: { port: 5001, key: 'k3y' },
      version: '1.10.0',
      projectKit: () => projectKit,
    },
    { query: new URLSearchParams(query), host: '127.0.0.1:5000', nonce: 'N0nce' },
  );
}

/** Drafts of `tiny`, the first `pictured` of them with a card picture, each a day newer. */
function draftsWith(count: number, pictured: number): DraftStore {
  const { store, root } = tempDrafts();
  for (let number = 1; number <= count; number += 1) {
    const slug = `draft-${number}`;
    createDraft(store, { slug, title: slug, kit: TINY, now: NOW });
    if (number > pictured) continue;
    store.writeText(slug, 'v1/build/shots/card.webp', 'RIFF');
    const time = new Date(NOW.getTime() + number * 86_400_000);
    utimesSync(join(root, slug, 'v1', 'build', 'shots', 'card.webp'), time, time);
  }
  return store;
}

const cardOf = (text: string, id: string): string =>
  [...text.matchAll(/<li class="kit-lib-card"[\s\S]*?<\/li>/g)]
    .map((match) => match[0])
    .find((card) => card.includes(`href="/kit/${id}"`)) ?? '';

const picturesIn = (card: string): string[] =>
  [...card.matchAll(/<img class="gallery-picture" src="[^"]*?(draft-\d+)[^"]*"/g)].map(
    (match) => match[1] ?? '',
  );

test('the page is the library: filters, the head with the two commands, groups of cards', () => {
  const text = list({ drafts: draftsWith(1, 0) });
  assert.ok(text.includes('<main class="k-page start library kit-page kit-library">'));
  assert.ok(text.includes('<h1>Kits</h1>'));
  assert.ok(!text.includes('info-block'));
  assert.ok(text.includes('placeholder="Search kits"'));
  assert.ok(text.includes('<code>/kitvas:learn</code>'));
  assert.ok(text.includes('kit use &lt;id&gt;</code>'));
  assert.ok(text.includes('src="/assets/kit.js"'));
});

test('the kit of the project is at the top, also when no draft was made with it', () => {
  const text = list({ drafts: draftsWith(1, 0), projectKit: 'broken' });
  assert.ok(/id="group-chosen">Used by this project</.test(text));
  assert.ok(text.indexOf('href="/kit/broken"') < text.indexOf('id="group-used"'));
});

test('a card shows its name, facts and words to be found by', () => {
  const card = cardOf(list({ drafts: draftsWith(2, 0) }), 'tiny');
  assert.ok(card.includes('<h3><a href="/kit/tiny">Tiny</a></h3>'));
  assert.ok(card.includes('<span>2 components</span><span>2 drafts</span><span>1.0.0</span>'));
  assert.ok(card.includes('<span class="kit-lib-dots" aria-hidden="true">'));
  assert.ok(/data-search="Tiny tiny [^"]+"/.test(card));
  const other = cardOf(list({ projectKit: 'kitvas-ui' }), 'tiny');
  assert.ok(other.includes('<span class="kit-lib-dots" aria-hidden="true">'));
  assert.ok(other.includes('<span>2 components</span><span>1.0.0</span>'), 'no drafts, no count');
});

test('the kits no draft was made with stand under "Without drafts"', () => {
  const text = list();
  assert.ok(/id="group-unused">Without drafts</.test(text));
  assert.ok(!text.includes('No drafts yet'));
});

test('three pictures or more show the newest three', () => {
  const card = cardOf(list({ drafts: draftsWith(4, 4) }), 'tiny');
  assert.deepEqual(picturesIn(card), ['draft-4', 'draft-3', 'draft-2']);
});

test('one or two pictures show the newest alone', () => {
  const card = cardOf(list({ drafts: draftsWith(2, 2) }), 'tiny');
  assert.deepEqual(picturesIn(card), ['draft-2']);
});

test('a kit without draft pictures has no picture box, only words and colour dots', () => {
  const text = list({ drafts: draftsWith(1, 0), projectKit: 'kitvas-ui' });
  const card = cardOf(text, 'tiny');
  assert.ok(!card.includes('kit-lib-picture'));
  assert.ok(card.includes('<span data-color="#1d2025"></span>'));
  const rule = '[data-color="#1d2025"] { background: #1d2025; }';
  assert.equal(text.split(rule).length - 1, 1);
  assert.ok(!/ style="/.test(text), 'no inline style attributes');
});

test('a kit with problems has a tag, one that cannot be read its id and no version', () => {
  const root = copyKit('tiny');
  const json = tinyKitJson();
  json.runtime = { entry: 'tsx/missing.ts', styles: { files: [] } };
  writeFileSync(join(root, 'tiny', 'kit.json'), JSON.stringify(json));
  const withProblems = cardOf(list({ kits: createFolderKitStore(root) }), 'tiny');
  // With no picture the tag stands in the words, under the facts.
  assert.ok(withProblems.includes('</p><p class="kit-lib-tag k-fix">Problems: 1</p></div></li>'));

  const broken = cardOf(list(), 'broken');
  assert.ok(broken.includes('<p class="kit-lib-tag k-fix">Cannot be read</p>'));
  assert.ok(broken.includes('<a href="/kit/broken">broken</a>'));
  assert.ok(broken.includes('<p class="kit-lib-meta k-meta"></p>'), 'nothing is known of it');
  assert.ok(!broken.includes('data-color'));
  assert.ok(!broken.includes('kit-lib-picture'));
});

test('the address narrows the cards, and the search still finds the ones it leaves out', () => {
  const drafts = draftsWith(1, 0);
  const parts = (query: string) => list({ query, drafts }).split('<div data-search-only>');
  const [shown = '', others = ''] = parts('show=drafts');
  assert.ok(cardOf(shown, 'tiny') !== '');
  assert.equal(cardOf(shown, 'broken'), '');
  assert.ok(cardOf(others, 'broken') !== '');
  const [problems = '', fine = ''] = parts('show=problems');
  assert.ok(cardOf(problems, 'broken') !== '');
  assert.equal(cardOf(problems, 'tiny'), '');
  assert.ok(cardOf(fine, 'tiny') !== '');
});
