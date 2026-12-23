// The action bar's words (redesign spec, goal 12; plan 19, task 4): the element's name, or how many
// are selected; Duplicate and Lock or Unlock as the context menu has them, off with its reason;
// one tab stop whose arrows go round. Outside a page every text shows as its key.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  barModel,
  roveIndex,
  selectionName,
  titleOf,
} from '../../../../../client/studio/edit/seltools/action-bar.ts';
import { createStore, type EditorState } from '../../../../../client/studio/edit/store.ts';
import type { StructureEntry } from '../../../../../src/studio/api/edit/structure-schemas.ts';

const ROOT = 'sections/Hero:section';
const BUTTON = `${ROOT}/Button`;
const TEXT = `${ROOT}/Text`;

function entry(id: string, own: Partial<StructureEntry> = {}): StructureEntry {
  return {
    id,
    file: 'src/tsx/sections/Hero.tsx',
    line: 4,
    column: 3,
    tag: id.slice(id.lastIndexOf('/') + 1),
    parent: ROOT,
    hash: '0000000000000001',
    text: null,
    props: [],
    component: null,
    movable: null,
    accepts: true,
    mixed: false,
    interactive: false,
    root: null,
    ...own,
  };
}

function state(selection: string[], more: Partial<EditorState> = {}): EditorState {
  const store = createStore('shop');
  store.set({
    on: true,
    selection,
    tree: [
      { id: BUTTON, parent: ROOT, name: 'Start free trial', count: 1 },
      { id: TEXT, parent: ROOT, name: 'Plans for every team', count: 1 },
    ],
    structure: {
      version: 2,
      folder: '/d/shop/v2',
      etags: {},
      elements: [
        entry(ROOT, { parent: null, root: 'section', movable: 'section-root' }),
        entry(BUTTON, { component: 'Button' }),
        entry(TEXT, { text: 'Plans for every team' }),
      ],
      sections: [],
    },
    ...more,
  });
  return store.get();
}

test('a kit component is named by the component, a plain element by its written text', () => {
  assert.deepEqual(selectionName(state([BUTTON])), { name: 'Button', component: true, count: 1 });
  assert.deepEqual(selectionName(state([TEXT])), {
    name: 'Plans for every team',
    component: false,
    count: 1,
  });
});

test('several selected elements are counted', () => {
  const named = selectionName(state([BUTTON, TEXT]));
  assert.equal(named.count, 2);
  assert.equal(named.component, false);
  assert.equal(named.name, 'seltools.many');
});

test("Duplicate and Lock are the menu's, with the key of the list of shortcuts", () => {
  const model = barModel(state([BUTTON]), false);
  assert.equal(model.duplicate.enabled, true);
  assert.equal(model.duplicate.label, 'menu.duplicate');
  assert.equal(model.duplicate.hint, 'Ctrl+D');
  assert.equal(model.lock.id, 'lock');
  assert.equal(model.lock.enabled, true);
});

test('a locked element offers Unlock', () => {
  const model = barModel(state([BUTTON], { locked: [BUTTON] }), true);
  assert.equal(model.lock.id, 'unlock');
  assert.equal(model.lock.label, 'menu.unlock');
  assert.equal(model.duplicate.hint, 'Cmd+D');
});

test('an action that is off says why, in the words of the menu', () => {
  const model = barModel(state([ROOT]), false);
  assert.equal(model.duplicate.enabled, false);
  assert.equal(model.duplicate.reason, 'menu.reason.section-root');
});

test("things' roots are section roots to the menu, but the board duplicates them", () => {
  // The second thing's file holds a statement's div above its return: its root is the second.
  const roots = ['board/Card1:div', 'board/Card2:div.2', 'board/Card3:div'];
  const thing = { parent: null, root: 'section', movable: 'section-root' } as const;
  const board = [
    ...roots.map((id) => entry(id, { ...thing, returned: true })),
    entry('board/Card2:div', thing),
  ];
  const withBoard = (selection: string[]): EditorState => {
    const page = state(selection);
    const structure = page.structure;
    if (structure === null) throw new Error('no structure');
    return { ...page, structure: { ...structure, elements: [...structure.elements, ...board] } };
  };
  const model = barModel(withBoard(roots), false);
  assert.equal(model.name, 'seltools.many');
  assert.equal(model.count, 3);
  assert.equal(model.duplicate.enabled, true);
  assert.equal(model.duplicate.reason, null);
  // One element of the page among them: the menu's answer stands.
  assert.equal(barModel(withBoard([ROOT, roots[0] ?? '']), false).duplicate.enabled, false);
  // The statement's div is no thing's root: the menu's answer stands for it too.
  const brought = barModel(withBoard(['board/Card1:div', 'board/Card2:div']), false);
  assert.equal(brought.duplicate.enabled, false);
});

test("a thing's actions come first in the bar, off with their reasons", () => {
  const inside = ['board/Card1:div/Button'];
  assert.deepEqual(barModel(state(inside), false).thing, []);
  const model = barModel(state(inside), false, [
    { act: 'put-back', reason: null },
    { act: 'use', reason: 'board.variant.stale' },
    { act: 'discard', reason: null },
  ]);
  assert.deepEqual(
    model.thing.map((one) => [one.act, one.label, one.enabled, one.reason]),
    [
      ['put-back', 'board.putBack', true, null],
      ['use', 'board.variant.use', false, 'board.variant.stale'],
      ['discard', 'board.variant.discard', true, null],
    ],
  );
});

test("a selection that is not in one thing carries none of a thing's actions", () => {
  // The model takes what the board says: with a thing and the page, it says nothing.
  assert.deepEqual(barModel(state([ROOT, 'board/Card1:div']), false, []).thing, []);
  assert.deepEqual(barModel(state(['board/Card1:div', 'board/Card2:div']), false).thing, []);
});

test('a title carries the key when there is one', () => {
  assert.equal(titleOf('Duplicate', null), 'Duplicate');
  assert.equal(titleOf('Duplicate', 'Ctrl+D'), 'seltools.withKey');
});

test('the toolbar arrows go round; Home and End go to the ends; other keys are not its own', () => {
  assert.equal(roveIndex(4, 3, 'ArrowRight'), 0);
  assert.equal(roveIndex(4, 0, 'ArrowLeft'), 3);
  assert.equal(roveIndex(4, 1, 'ArrowRight'), 2);
  assert.equal(roveIndex(4, 2, 'Home'), 0);
  assert.equal(roveIndex(4, 0, 'End'), 3);
  assert.equal(roveIndex(4, 0, 'ArrowUp'), null);
  assert.equal(roveIndex(0, 0, 'ArrowRight'), null);
});
