import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  boardIssues,
  checkLayout,
  drawnThings,
  readVersionBoard,
} from '../../../../src/drafts/index.ts';
import { createFolderKitStore } from '../../../../src/kit/adapters/folder-store.ts';
import { GOOD_LAYOUT, shopDraft } from '../../../helpers/draft/drafts.ts';
import { FIXTURE_KITS } from '../../../helpers/kit/kits.ts';

const kits = createFolderKitStore(FIXTURE_KITS);

const BOARD = JSON.stringify({
  schemaVersion: 1,
  things: [
    { name: 'Quote', x: 0, y: 0, box: 300, card: 1280 },
    { name: 'PriceCard', x: 400, y: 0, box: 300, card: 1280 },
  ],
});

/** A draft whose board names two things; `Quote` has both its files, `PriceCard` has none. */
function boarded() {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  store.writeText('shop', 'v1/board/things.json', BOARD);
  store.writeText('shop', 'v1/src/tsx/board/Quote.tsx', 'export const Quote = () => null;\n');
  store.writeText('shop', 'v1/src/scss/board/quote.scss', '');
  return store;
}

test('a version with no board file has the empty board', () => {
  const { store } = shopDraft();
  assert.deepEqual(readVersionBoard(store, 'shop', 'v1'), { schemaVersion: 1, things: [] });
  store.writeText('shop', 'v1/board/things.json', '{"schemaVersion":');
  assert.deepEqual(readVersionBoard(store, 'shop', 'v1'), { schemaVersion: 1, things: [] });
  assert.deepEqual(drawnThings(store, 'shop', 'v1'), []);
  assert.deepEqual(boardIssues(store, 'shop', 'v1'), []);
});

test('a thing named in the board file without its files is an issue of the layout and stays out of the entry', () => {
  const store = boarded();
  assert.deepEqual(drawnThings(store, 'shop', 'v1'), ['Quote']);
  const report = checkLayout(store, kits, 'shop');
  assert.deepEqual(report.issues, [
    {
      path: 'board.PriceCard',
      key: 'draftIssue.boardThingMissing',
      params: { name: 'PriceCard' },
    },
  ]);
  // The page and the other thing still build: the entry is written.
  assert.deepEqual(report.generated, ['v1/src/tsx/index.tsx', 'v1/src/scss/index.scss']);
  const tsx = store.readText('shop', 'v1/src/tsx/index.tsx') ?? '';
  assert.ok(tsx.includes("import { Quote } from './board/Quote.tsx';"));
  assert.ok(tsx.includes('export const Board = { Quote };'));
  assert.ok(!tsx.includes('PriceCard'));
  const scss = store.readText('shop', 'v1/src/scss/index.scss') ?? '';
  assert.ok(scss.includes("@use 'board/quote';"));
  assert.ok(!scss.includes('price-card'));
});

test('a board with no thing leaves the layout report as it was', () => {
  const { store } = shopDraft();
  store.writeText('shop', 'v1/md/layout.md', GOOD_LAYOUT);
  const report = checkLayout(store, kits, 'shop');
  assert.equal(report.valid, true);
  assert.deepEqual(report.issues, []);
  assert.ok(!(store.readText('shop', 'v1/src/tsx/index.tsx') ?? '').includes('Board'));
});
