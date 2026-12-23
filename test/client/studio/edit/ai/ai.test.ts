// The Chat tab's small rules (spec 4d, goal 2; plan 17, task B): how a request names its elements,
// which elements Ask again keeps, and when a variant can be tried.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TreeNode } from '../../../../../client/channel/edit-protocol.ts';
import { blockedOf, namesOf, presenceOf } from '../../../../../client/studio/edit/ai/ai.ts';
import type { StructureEntry } from '../../../../../src/studio/api/edit/structure-schemas.ts';

const ID = 'sections/Hero:section/Stack/Button';
const OTHER = 'sections/Hero:section/Stack/Text';
const LONG = 'sections/Hero:section/Stack/Card';

const node = (id: string, name: string): TreeNode => ({ id, parent: null, name, count: 1 });

const entry = (
  id: string,
  tag: string,
  component: string | null = null,
  text: string | null = null,
): StructureEntry => ({
  id,
  file: 'src/tsx/sections/Hero.tsx',
  line: 4,
  column: 3,
  tag,
  parent: null,
  hash: '0000000000000001',
  text,
  props: [],
  component,
  movable: null,
  accepts: true,
  mixed: false,
  interactive: false,
  root: null,
});

test('before the structure is read, an element is named as its row, else by its id', () => {
  const nameOf = namesOf({ tree: [node(ID, ' Buy now ')], structure: null });
  assert.equal(nameOf(ID), 'Button');
  assert.equal(nameOf(OTHER), 'Hero / Text');
});

test('a long written text is cut', () => {
  const name = namesOf({
    tree: [node(LONG, '')],
    structure: {
      version: 2,
      folder: '/d/shop/v2',
      etags: {},
      elements: [entry(LONG, 'Card', 'Card', 'x'.repeat(60))],
      sections: [],
    },
  })(LONG);
  assert.equal(name.length, 40);
  assert.ok(name.endsWith('…'));
});

test("an element is named by its written text, else as its row, never by the page's text", () => {
  const nameOf = namesOf({
    tree: [
      { ...node('head', 'TopicsSign in'), cls: 'site-header' },
      { ...node('card', 'BasicChoose'), parent: 'head' },
      { ...node('menu', 'OneTwo'), parent: 'card' },
      { ...node('buy', 'Buy now'), parent: 'menu' },
      node('band', 'Start todayBuy now'),
      node('chart', 'Jan$64.1kFeb$65'),
    ],
    structure: {
      version: 2,
      folder: '/d/shop/v2',
      etags: {},
      elements: [
        entry('head', 'header'),
        entry('card', 'PlanCard'),
        entry('menu', 'Menu', 'Menu'),
        entry('buy', 'Button', 'Button', 'Buy now'),
        entry('band', 'Band', 'Band'),
        entry('chart', 'LineChart', 'LineChart'),
      ],
      sections: [{ id: 'get-started', element: 'band', purpose: 'Asks to start' }],
    },
  });
  assert.deepEqual(['head', 'card', 'menu', 'buy', 'band', 'chart'].map(nameOf), [
    'Site header',
    'PlanCard',
    'Menu',
    'Buy now',
    'Get started',
    'LineChart',
  ]);
});

test('Ask again keeps the elements in the tree; every one while the tree is not read', () => {
  assert.equal(presenceOf([])(ID), true);
  const present = presenceOf([node(ID, 'Buy')]);
  assert.equal(present(ID), true);
  assert.equal(present(OTHER), false);
});

test('a variant is tried in Edit only, and never while an older version is shown', () => {
  assert.equal(blockedOf({ on: true, viewing: null }), null);
  assert.equal(blockedOf({ on: false, viewing: null }), 'ai.blocked.edit');
  assert.equal(blockedOf({ on: true, viewing: 1 }), 'ai.blocked.viewing');
});
