import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  moveInTree,
  type TreeNode,
  visibleRows,
} from '../../../kits/kitvas-ui/tsx/display/Tree/tree.ts';

const NODES: TreeNode[] = [
  {
    id: 'shoes',
    label: 'Shoes',
    children: [
      { id: 'boots', label: 'Boots', children: [{ id: 'winter', label: 'Winter boots' }] },
      { id: 'sandals', label: 'Sandals' },
    ],
  },
  { id: 'bags', label: 'Bags', children: [] },
  { id: 'socks', label: 'Socks' },
];

const ids = (open: string[]) => visibleRows(NODES, new Set(open)).map((row) => row.node.id);

test('only what stands under open nodes is a row', () => {
  assert.deepEqual(ids([]), ['shoes', 'bags', 'socks']);
  assert.deepEqual(ids(['shoes']), ['shoes', 'boots', 'sandals', 'bags', 'socks']);
  assert.deepEqual(ids(['boots']), ['shoes', 'bags', 'socks']);
  assert.deepEqual(ids(['shoes', 'boots']), [
    'shoes',
    'boots',
    'winter',
    'sandals',
    'bags',
    'socks',
  ]);
});

test('a row knows its level, its place among its siblings and whether it opens', () => {
  const rows = visibleRows(NODES, new Set(['shoes']));
  assert.deepEqual(
    rows.map(({ level, place, count, open }) => ({ level, place, count, open })),
    [
      { level: 1, place: 1, count: 3, open: true },
      { level: 2, place: 1, count: 2, open: false },
      { level: 2, place: 2, count: 2, open: undefined },
      { level: 1, place: 2, count: 3, open: undefined },
      { level: 1, place: 3, count: 3, open: undefined },
    ],
  );
});

test('a thousand nodes become a thousand rows', () => {
  const many = Array.from({ length: 1000 }, (_, at) => ({ id: `n${at}`, label: `Order ${at}` }));
  assert.equal(visibleRows(many, new Set()).length, 1000);
});

const move = (open: string[], from: string, key: string) => {
  const rows = visibleRows(NODES, new Set(open));
  const at = rows.findIndex((row) => row.node.id === from);
  const answer = moveInTree(rows, at, key);
  return answer === undefined || answer === 'toggle' ? answer : rows[answer]?.node.id;
};

test('Up, Down, Home and End walk the visible rows and stop at the ends', () => {
  assert.equal(move(['shoes'], 'sandals', 'ArrowDown'), 'bags');
  assert.equal(move(['shoes'], 'boots', 'ArrowUp'), 'shoes');
  assert.equal(move([], 'shoes', 'ArrowUp'), 'shoes');
  assert.equal(move([], 'socks', 'ArrowDown'), 'socks');
  assert.equal(move([], 'bags', 'Home'), 'shoes');
  assert.equal(move([], 'bags', 'End'), 'socks');
});

test('Right opens a closed node, then goes to its first child', () => {
  assert.equal(move([], 'shoes', 'ArrowRight'), 'toggle');
  assert.equal(move(['shoes'], 'shoes', 'ArrowRight'), 'boots');
  assert.equal(move([], 'socks', 'ArrowRight'), undefined);
});

test('Left closes an open node, else goes to the parent', () => {
  assert.equal(move(['shoes'], 'shoes', 'ArrowLeft'), 'toggle');
  assert.equal(move(['shoes'], 'boots', 'ArrowLeft'), 'shoes');
  assert.equal(move(['shoes'], 'sandals', 'ArrowLeft'), 'shoes');
  assert.equal(move([], 'socks', 'ArrowLeft'), undefined);
});

test('a letter goes to the next row that starts with it, round the end', () => {
  assert.equal(move(['shoes'], 'shoes', 's'), 'sandals');
  assert.equal(move(['shoes'], 'sandals', 'S'), 'socks');
  assert.equal(move(['shoes'], 'socks', 's'), 'shoes');
  assert.equal(move([], 'shoes', 'x'), undefined);
  assert.equal(move([], 'shoes', 'Tab'), undefined);
});
