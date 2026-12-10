import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  appendRenames,
  builtIds,
  createDraft,
  type DraftStore,
  deleteDraft,
  linkProblem,
  linksNow,
  readLinks,
  restoreDraft,
  setLink,
} from '../../../../src/drafts/index.ts';
import { KitvasError } from '../../../../src/shared/index.ts';
import { NOW, shopDraft, TINY, writeVersionFiles } from '../../../helpers/draft/drafts.ts';

const T1 = new Date('2026-11-24T10:30:00.000Z');
const OLD = 'sections/Hero:section/Button';
const MOVED = 'sections/Hero:section/Stack/Button';
const OTHER = 'sections/Hero:section/Link';

const idsFile = (...ids: string[]): string =>
  JSON.stringify({
    schemaVersion: 1,
    ids: Object.fromEntries(
      ids.map((id, at) => [
        id,
        { file: 'src/tsx/sections/Hero.tsx', line: at + 1, column: 1, tag: 'a' },
      ]),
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

/** `shop` (built, with two elements) and `cart` (two states), and a craft draft `chip`. */
function setup(): DraftStore {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsFile(OLD, OTHER) });
  createDraft(store, { slug: 'cart', title: 'Cart', kit: TINY, now: NOW });
  writeVersionFiles(store, 'cart', 1, { 'src/json/states.json': STATES });
  createDraft(store, {
    slug: 'chip',
    title: 'Chip',
    kit: TINY,
    now: NOW,
    kind: 'craft',
    craft: { subject: 'component', name: 'Chip', description: 'A small tag' },
  });
  return store;
}

const refused = (error: unknown): boolean =>
  error instanceof KitvasError && error.code === 'LINK_INVALID';

test('setLink stores the element as the latest version names it and returns the target it had before', () => {
  const store = setup();
  assert.equal(setLink(store, 'shop', OLD, { draft: 'cart' }, T1), null);
  assert.deepEqual(setLink(store, 'shop', OLD, { draft: 'cart', state: 'empty' }, T1), {
    draft: 'cart',
  });
  const { links } = readLinks(store, 'shop');
  assert.deepEqual(links, [
    {
      element: OLD,
      version: 1,
      at: T1.toISOString(),
      to: { draft: 'cart', state: 'empty' },
    },
  ]);
  assert.deepEqual(setLink(store, 'shop', OLD, null, T1), { draft: 'cart', state: 'empty' });
  assert.deepEqual(readLinks(store, 'shop').links, []);
});

test('setLink refuses an element the latest build does not have, a missing or craft target and an unknown state', () => {
  const store = setup();
  assert.throws(
    () => setLink(store, 'shop', 'sections/Hero:section/Gone', { draft: 'cart' }, T1),
    refused,
  );
  assert.throws(() => setLink(store, 'shop', OLD, { draft: 'nowhere' }, T1), refused);
  assert.throws(() => setLink(store, 'shop', OLD, { draft: 'chip' }, T1), refused);
  assert.throws(
    () => setLink(store, 'shop', OLD, { draft: 'cart', state: 'loading' }, T1),
    refused,
  );
  assert.throws(() => setLink(store, 'chip', OLD, { draft: 'cart' }, T1), refused);
  // A draft with no build has nothing to link.
  assert.throws(() => setLink(store, 'cart', OLD, { draft: 'shop' }, T1), refused);
  assert.deepEqual(readLinks(store, 'shop').links, []);
});

test("a link follows its element through an edit's rename", () => {
  const store = setup();
  setLink(store, 'shop', OLD, { draft: 'cart' }, T1);
  appendRenames(store, 'shop', 1, {
    at: '2026-11-25T10:00:00.000Z',
    renames: { [OLD]: MOVED },
    created: [],
  });
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsFile(MOVED, OTHER) });
  assert.equal(linksNow(store, 'shop', 1)[0]?.current, MOVED);
});

test('a broken links file reads as empty', () => {
  const store = setup();
  store.writeText('shop', 'links.json', '{ nope');
  assert.deepEqual(readLinks(store, 'shop'), { schemaVersion: 1, links: [] });
  store.writeText('shop', 'links.json', '{"schemaVersion":1,"links":[{"element":"x"}]}');
  assert.deepEqual(readLinks(store, 'shop').links, []);
});

test('a link to a trashed draft is broken and works again after a restore', () => {
  const store = setup();
  setLink(store, 'shop', OLD, { draft: 'cart' }, T1);
  const problem = () => {
    const link = linksNow(store, 'shop', 1)[0];
    assert.ok(link);
    return linkProblem(store, link, builtIds(store, 'shop', 1));
  };
  assert.equal(problem(), null);
  deleteDraft(store, 'cart', T1);
  assert.equal(problem(), 'draft');
  restoreDraft(store, 'cart');
  assert.equal(problem(), null);
});

test('a link whose element is gone from the build is broken', () => {
  const store = setup();
  setLink(store, 'shop', OLD, { draft: 'cart' }, T1);
  writeVersionFiles(store, 'shop', 1, { 'build/json/ids.json': idsFile(OTHER) });
  const link = linksNow(store, 'shop', 1)[0];
  assert.ok(link);
  assert.equal(link.current, null);
  assert.equal(linkProblem(store, link, builtIds(store, 'shop', 1)), 'element');
});
