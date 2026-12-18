import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkScenes, readScenes } from '../../../../src/drafts/index.ts';
import { shopDraft } from '../../../helpers/draft/drafts.ts';

const FILE = 'v1/src/json/scenes.json';
const SCENES = [
  { id: 'oven', label: 'The oven', at: 0, wait: 3 },
  { id: 'day', label: 'Loaves by hour', at: 2.5, wait: 4 },
];

test('a missing file reads as none and is no problem; a file that is not JSON is one', () => {
  const { store } = shopDraft();
  assert.equal(readScenes(store, 'shop', 'v1'), null);
  assert.deepEqual(checkScenes(store, 'shop', 'v1', ['hero']), []);

  store.writeText('shop', FILE, '{ not json');
  assert.equal(readScenes(store, 'shop', 'v1'), null);
  assert.deepEqual(
    checkScenes(store, 'shop', 'v1', ['hero']).map((issue) => issue.key),
    ['draftIssue.scenesInvalid'],
  );
});

test('a good file reads in the order of the file, and its section is checked', () => {
  const { store } = shopDraft();
  store.writeText(
    'shop',
    FILE,
    JSON.stringify({ schemaVersion: 1, section: 'hero', scenes: SCENES }),
  );
  assert.deepEqual(readScenes(store, 'shop', 'v1'), { section: 'hero', scenes: SCENES });
  assert.deepEqual(checkScenes(store, 'shop', 'v1', ['hero']), []);
  assert.deepEqual(
    checkScenes(store, 'shop', 'v1', ['order-summary']).map((issue) => issue.key),
    ['draftIssue.scenesSection'],
  );
});
