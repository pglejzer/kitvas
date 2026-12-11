// Drafts for the flow tests: `shop` (built, two elements), `cart` (two states, built) and a craft
// draft `chip`; the one link of `shop` leads from `BUTTON` to `cart` in its `empty` state.

import { createDraft, type DraftStore, setLink } from '../../../src/drafts/index.ts';
import type { FlowsFile } from '../../../src/shared/index.ts';
import { NOW, shopDraft, TINY, writeVersionFiles } from '../draft/drafts.ts';

export const BUTTON = 'sections/Hero:section/Button';
export const LINK = 'sections/Hero:section/Link';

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

const CART_STATES = JSON.stringify({
  schemaVersion: 1,
  default: 'filled',
  states: [
    { id: 'filled', label: 'With data' },
    { id: 'empty', label: 'Empty' },
  ],
});

/** The drafts with no link yet. */
export function flowDrafts(): DraftStore {
  const { store } = shopDraft();
  writeVersionFiles(store, 'shop', 1, {
    'build/json/ids.json': idsFile(BUTTON, LINK),
    'build/html/index.html': '<!doctype html>',
  });
  createDraft(store, { slug: 'cart', title: 'Cart', kit: TINY, now: NOW });
  writeVersionFiles(store, 'cart', 1, {
    'src/json/states.json': CART_STATES,
    'build/json/ids.json': idsFile(),
    'build/html/index.html': '<!doctype html>',
  });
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

/** The drafts with `shop`'s button linked to the empty cart. */
export function linkedDrafts(): DraftStore {
  const store = flowDrafts();
  setLink(store, 'shop', BUTTON, { draft: 'cart', state: 'empty' }, NOW);
  return store;
}

export const flowsOf = (...flows: FlowsFile['flows']): (() => FlowsFile) => {
  return () => ({ schemaVersion: 1, flows });
};
