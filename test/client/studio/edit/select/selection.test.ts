import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addsToSelection, type TreeNode } from '../../../../../client/channel/edit-protocol.ts';
import {
  filterTree,
  firstChildOf,
  keptSelection,
  mergeTree,
  nextSelection,
  pageNodes,
  parentOf,
  tagOfId,
} from '../../../../../client/studio/edit/select/selection.ts';

const node = (id: string, parent: string | null, name: string, count = 1): TreeNode => ({
  id,
  parent,
  name,
  count,
});

const tree: TreeNode[] = [
  node('sections/Hero:section', null, 'Hero'),
  node('sections/Hero:section/Stack', 'sections/Hero:section', 'stack'),
  node('sections/Hero:section/Stack/Button', 'sections/Hero:section/Stack', 'Buy now'),
  node('sections/Hero:section/Stack/Text', 'sections/Hero:section/Stack', 'Welcome', 3),
];

test('a click replaces the selection', () => {
  assert.deepEqual(nextSelection(['a', 'b'], { id: 'c', add: false }), ['c']);
});

test('shift adds an element that is not selected', () => {
  assert.deepEqual(nextSelection(['a'], { id: 'b', add: true }), ['a', 'b']);
});

test('shift removes an element that is selected', () => {
  assert.deepEqual(nextSelection(['a', 'b'], { id: 'a', add: true }), ['b']);
});

test('Ctrl+click adds, a second Ctrl+click removes', () => {
  const add = addsToSelection({ shiftKey: false, ctrlKey: true, metaKey: false });
  const once = nextSelection(['a'], { id: 'b', add });
  assert.deepEqual(once, ['a', 'b']);
  assert.deepEqual(nextSelection(once, { id: 'b', add }), ['a']);
});

test('Cmd+click adds as Shift+click does', () => {
  const add = addsToSelection({ shiftKey: false, ctrlKey: false, metaKey: true });
  assert.deepEqual(nextSelection(['a'], { id: 'b', add }), ['a', 'b']);
});

test('a click outside any element clears the selection', () => {
  assert.deepEqual(nextSelection(['a'], { id: null, add: false }), []);
});

test('a shift click outside any element keeps the selection', () => {
  assert.deepEqual(nextSelection(['a'], { id: null, add: true }), ['a']);
});

test('parentOf gives the parent id and null at the top or for an unknown id', () => {
  assert.equal(parentOf(tree, 'sections/Hero:section/Stack'), 'sections/Hero:section');
  assert.equal(parentOf(tree, 'sections/Hero:section'), null);
  assert.equal(parentOf(tree, 'nope'), null);
});

test('firstChildOf gives the first child in document order and null for a leaf', () => {
  assert.equal(
    firstChildOf(tree, 'sections/Hero:section/Stack'),
    'sections/Hero:section/Stack/Button',
  );
  assert.equal(firstChildOf(tree, 'sections/Hero:section/Stack/Button'), null);
});

test('tagOfId reads the last tag of the path after the file stem', () => {
  assert.equal(tagOfId('sections/Hero:section/Stack/Button'), 'Button');
  assert.equal(tagOfId('sections/Hero:section'), 'section');
});

test('filterTree with an empty query keeps every node', () => {
  assert.deepEqual(filterTree(tree, '  '), tree);
});

test('filterTree matches the name without regard to case', () => {
  const ids = filterTree(tree, 'BUY').map((item) => item.id);
  assert.deepEqual(ids, [
    'sections/Hero:section',
    'sections/Hero:section/Stack',
    'sections/Hero:section/Stack/Button',
  ]);
});

test('filterTree matches the tag part of the id', () => {
  const ids = filterTree(tree, 'text').map((item) => item.id);
  assert.deepEqual(ids, [
    'sections/Hero:section',
    'sections/Hero:section/Stack',
    'sections/Hero:section/Stack/Text',
  ]);
});

test('filterTree returns nothing when no node matches', () => {
  assert.deepEqual(filterTree(tree, 'zzz'), []);
});

test('filterTree does not match the file stem of an id', () => {
  assert.deepEqual(filterTree([node('sections/Hero:div', null, 'x')], 'hero'), []);
});

const hero = node('sections/Hero:section', null, 'Hero');
const title = node('sections/Hero:section/h1', hero.id, 'Welcome');
const price = node('board/PriceCard:div', null, 'div');
const amount = node('board/PriceCard:div/p', price.id, '12');
const note = node('board/Note:div', null, 'div');

test("a frame tells the tree of what it draws: a thing's nodes stand after the page's", () => {
  // The thing's frame is the edit card and answers: the page's nodes stay.
  assert.deepEqual(mergeTree([hero, title], [price, amount], 'PriceCard', 'PriceCard'), [
    hero,
    title,
    price,
    amount,
  ]);
  // The page's card answers beside it: the thing's nodes stay.
  assert.deepEqual(mergeTree([hero, title, price, amount], [hero], null, 'PriceCard'), [
    hero,
    price,
    amount,
  ]);
  // The thing drawn again without one element: its own nodes are replaced, never doubled.
  assert.deepEqual(mergeTree([hero, price, amount], [price], 'PriceCard', 'PriceCard'), [
    hero,
    price,
  ]);
});

test('the tree holds one thing at most: the one whose frame is the edit card', () => {
  // Another thing's frame became the edit card.
  assert.deepEqual(mergeTree([hero, price, amount], [note], 'Note', 'Note'), [hero, note]);
  // The edit card shows the page again: the page's answer is the whole tree.
  assert.deepEqual(mergeTree([hero, price, amount], [hero, title], null, null), [hero, title]);
});

test('the Layers pane lists the nodes of the page, none of a thing', () => {
  assert.deepEqual(pageNodes([hero, title, price, amount]), [hero, title]);
  assert.deepEqual(pageNodes([price]), []);
});

test('a frame drops from the selection only the elements it would draw', () => {
  const gone = 'sections/Hero:section/h2';
  // The page's tree after a build: its own element that is gone leaves, a thing's element stays.
  assert.deepEqual(keptSelection([gone, price.id, title.id], [hero, title], null), [
    price.id,
    title.id,
  ]);
  // The thing's tree: its element that is gone leaves, the page's and another thing's stay.
  assert.deepEqual(keptSelection([amount.id, title.id, note.id], [price], 'PriceCard'), [
    title.id,
    note.id,
  ]);
  // A frame that drew nothing says nothing about what is gone.
  assert.deepEqual(keptSelection([gone, amount.id], [], null), [gone, amount.id]);
});

test("after a tool's change the element around stands for one that left", () => {
  const chart = 'sections/Overview:Band/Stack/Chart';
  const around = 'sections/Overview:Band/Stack';
  const root = 'sections/Overview:Band';
  const has = (...ids: string[]) => ids.map((each) => ({ ...hero, id: each }));
  assert.deepEqual(keptSelection([chart], has(root, around), null, true), [around]);
  // Two levels gone, and each element once.
  assert.deepEqual(keptSelection([chart, root], has(root), null, true), [root]);
  // The whole section is gone: nothing stands for it.
  assert.deepEqual(keptSelection([chart], has('sections/Hero:section'), null, true), []);
});
