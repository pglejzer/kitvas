import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDraft, type DraftStore, setLink, walkFlow } from '../../../../src/drafts/index.ts';
import {
  GOOD_LAYOUT,
  NOW,
  shopDraft,
  TINY,
  writeVersionFiles,
} from '../../../helpers/draft/drafts.ts';

const HERO = 'sections/Hero:section/Button';
const SUMMARY = 'sections/OrderSummary:section/Button';

const idsFile = (...entries: [string, number][]): string =>
  JSON.stringify({
    schemaVersion: 1,
    ids: Object.fromEntries(
      entries.map(([id, line]) => [id, { file: 'src/tsx/x.tsx', line, column: 1, tag: 'button' }]),
    ),
  });

const STATES = JSON.stringify({
  schemaVersion: 1,
  default: 'filled',
  states: [
    { id: 'filled', label: 'With data' },
    { id: 'empty', label: 'Empty' },
  ],
});

/** `shop` has two sections and two states; `cart` and `pay` are built drafts with one state. */
function setup(): DraftStore {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, {
    'src/json/states.json': STATES,
    'md/layout.md': GOOD_LAYOUT,
  });
  for (const [slug, title] of [
    ['cart', 'Cart'],
    ['pay', 'Pay'],
  ] as const) {
    createDraft(store, { slug, title, kit: TINY, now: NOW });
  }
  return store;
}

test('walkFlow orders screens by section order, then position', () => {
  const store = setup();
  // The summary's button stands on an earlier line than the hero's, but its section comes later.
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsFile([SUMMARY, 1], [HERO, 40]) });
  setLink(store, 'shop', SUMMARY, { draft: 'pay' }, NOW);
  setLink(store, 'shop', HERO, { draft: 'cart' }, NOW);
  assert.deepEqual(walkFlow(store, { draft: 'shop' }), {
    screens: [
      { draft: 'shop', state: 'filled' },
      { draft: 'cart', state: 'filled' },
      { draft: 'pay', state: 'filled' },
    ],
    broken: [],
    start: null,
  });
});

test('walkFlow stops on a loop and keeps first-reach order', () => {
  const store = setup();
  const BACK = 'sections/Hero:section/Back';
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsFile([HERO, 1], [SUMMARY, 2]) });
  writeVersionFiles(store, 'cart', 1, { 'build/json/ids.json': idsFile([BACK, 1]) });
  setLink(store, 'shop', HERO, { draft: 'cart' }, NOW);
  setLink(store, 'shop', SUMMARY, { draft: 'shop', state: 'empty' }, NOW);
  setLink(store, 'cart', BACK, { draft: 'shop' }, NOW);
  assert.deepEqual(walkFlow(store, { draft: 'shop' }).screens, [
    { draft: 'shop', state: 'filled' },
    { draft: 'cart', state: 'filled' },
    { draft: 'shop', state: 'empty' },
  ]);
});

test('walkFlow lists a broken link once and does not follow it', () => {
  const store = setup();
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsFile([HERO, 1]) });
  setLink(store, 'shop', HERO, { draft: 'pay' }, NOW);
  // A later build no longer has the linked element.
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsFile([SUMMARY, 1]) });
  assert.deepEqual(walkFlow(store, { draft: 'shop', state: 'empty' }), {
    screens: [{ draft: 'shop', state: 'empty' }],
    broken: [{ draft: 'shop', element: HERO, to: { draft: 'pay' }, problem: 'element' }],
    start: null,
  });
});

test('walkFlow names a missing start', () => {
  const store = setup();
  assert.deepEqual(walkFlow(store, { draft: 'nowhere' }), {
    screens: [],
    broken: [],
    start: 'draft',
  });
  assert.equal(walkFlow(store, { draft: 'shop', state: 'loading' }).start, 'state');
});
