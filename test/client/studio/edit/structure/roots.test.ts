// The page's roots (ADR 0104): what the page's components return, and of those the ones the
// frame draws.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TreeNode } from '../../../../../client/channel/edit-protocol.ts';
import { drawnRoots } from '../../../../../client/studio/edit/structure/roots.ts';
import type {
  Structure,
  StructureEntry,
} from '../../../../../src/studio/api/edit/structure-schemas.ts';

const entry = (id: string, over: Partial<StructureEntry> = {}): StructureEntry => ({
  id,
  file: 'src/tsx/sections/Insights.tsx',
  line: 1,
  column: 1,
  tag: 'section',
  parent: null,
  hash: '0123456789abcdef',
  text: null,
  props: [],
  component: null,
  movable: 'section-root',
  accepts: true,
  mixed: false,
  interactive: false,
  root: 'section',
  ...over,
});

const node = (id: string, parent: string | null = null): TreeNode => ({
  id,
  parent,
  name: id,
  count: 1,
});

const HERO = 'sections/Hero:section';
// A statement above the returns holds a div, and the section returns a root a state.
const CELL = 'sections/Insights:div';
const LOADING = 'sections/Insights:section';
const EMPTY = 'sections/Insights:section.2';
const FILLED = 'sections/Insights:section.3';
const THING = 'board/Quote1:div';

const STRUCTURE: Structure = {
  version: 2,
  folder: '/d/shop/v2',
  etags: {},
  elements: [
    entry(HERO, { returned: true }),
    entry(CELL),
    entry(LOADING, { returned: true }),
    entry(EMPTY, { returned: true }),
    entry(FILLED, { returned: true }),
    entry(`${FILLED}/p`, { parent: FILLED, root: null, movable: null }),
    entry(THING, { returned: true }),
  ],
  sections: [],
};

const ids = (tree: TreeNode[], structure: Structure | null = STRUCTURE): string[] =>
  drawnRoots({ structure, tree }).map((one) => one.id);

test('the roots the frame draws, in page order', () => {
  const tree = [node(HERO), node(FILLED), node(`${FILLED}/p`, FILLED)];
  assert.deepEqual(ids(tree), [HERO, FILLED]);
});

test('before the frame tells its tree, every root the page returns', () => {
  assert.deepEqual(ids([]), [HERO, LOADING, EMPTY, FILLED]);
});

test("never a statement's element, and never a thing's root", () => {
  const tree = [node(CELL), node(HERO), node(THING)];
  assert.deepEqual(ids(tree), [HERO]);
});

test('none before the structure is read', () => {
  assert.deepEqual(ids([node(HERO)], null), []);
});
