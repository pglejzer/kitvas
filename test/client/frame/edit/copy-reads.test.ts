// What the frame reads of one drawn copy (`copy-reads.ts`): the values its props had, for a
// detached copy on the board, and the row it is in, for a change in that row only. The renderer's
// fibers are plain objects here, hung on a plain node under a key as the renderer names it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readCopy, readRow } from '../../../../client/frame/edit/copy-reads.ts';
import { READ_BOUNDS } from '../../../../client/frame/edit/items.ts';
import { MAX_READ_TEXT } from '../../../../src/shared/values/reads.ts';

type Fiber = {
  key: string | null;
  type: unknown;
  memoizedProps: Record<string, unknown>;
  return: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;
};

const fiber = (props: Record<string, unknown>, over: Partial<Fiber> = {}): Fiber => ({
  key: null,
  type: 'div',
  memoizedProps: props,
  return: null,
  child: null,
  sibling: null,
  ...over,
});

/** Hangs `children` under `parent` in their order. */
function link(parent: Fiber, ...children: Fiber[]): Fiber {
  parent.child = children[0] ?? null;
  children.forEach((child, at) => {
    child.return = parent;
    child.sibling = children[at + 1] ?? null;
  });
  return parent;
}

/** A drawn node as the page has it: its fiber under the renderer's key. */
const node = (one: Fiber): Record<string, unknown> => ({ className: 'x', __reactFiber$k3q: one });

const LI = 'sections/roster/RosterRow:li';
const BADGE = `${LI}/Badge`;
const ICON = `${BADGE}/i`;
const NEXT = `${LI}/Text`;
const CALLER = 'sections/Roster:section/ul/RosterRow';

function Row(): null {
  return null;
}

function Badge(): null {
  return null;
}

/** A badge component that hands its id to its span, which holds an icon; a text beside it. */
function badgeCopy(props: Record<string, unknown>) {
  const badge = fiber({ 'data-ks': BADGE, ...props }, { type: Badge });
  const span = fiber({ 'data-ks': BADGE, className: 'badge' }, { type: 'span' });
  const icon = fiber({ 'data-ks': ICON, name: 'star' }, { type: 'i' });
  link(span, icon);
  link(badge, span);
  const li = fiber({ 'data-ks': LI, className: 'roster__row' }, { type: 'li' });
  link(li, badge, fiber({ 'data-ks': NEXT, children: 'Lead' }));
  return { li, badge, span };
}

test('readCopy: the outermost fiber of the id first, then each id inside it once', () => {
  const { span } = badgeCopy({ text: 'Ada', size: 24, tone: null, open: false, children: 'Hi' });
  assert.deepEqual(readCopy(node(span), READ_BOUNDS), [
    { id: BADGE, slot: 'text', value: 'Ada' },
    { id: BADGE, slot: 'size', value: 24 },
    { id: BADGE, slot: 'tone', value: null },
    { id: BADGE, slot: 'open', value: false },
    { id: BADGE, slot: 0, value: 'Hi' },
    // The span carries the same id: the component's props are the ones the draft wrote.
    { id: ICON, slot: 'name', value: 'star' },
  ]);
});

/** An element as the renderer makes one from JSX. */
const drawn = (type: unknown, props: Record<string, unknown> = {}) => ({
  $$typeof: Symbol.for('react.transitional.element'),
  type,
  key: null,
  props,
});

function SparkIcon(): null {
  return null;
}

const Tally = Object.assign(() => null, { displayName: 'TallyBadge' });

// Failed while only a string, a number, a boolean or null was read: an element was left out.
test('readCopy: an element prop and an element child read as their name, props and children', () => {
  const { span } = badgeCopy({
    icon: drawn(SparkIcon, { size: 16, 'data-ks': 'x', onPick: () => undefined, gone: undefined }),
    aside: drawn(Tally, { children: 'three' }),
    children: [drawn('b', { className: 'name', children: ['In', 'box'] }), 'and'],
  });
  assert.deepEqual(readCopy(node(span), READ_BOUNDS), [
    { id: BADGE, slot: 'icon', value: { element: 'SparkIcon', props: { size: 16 }, children: [] } },
    { id: BADGE, slot: 'aside', value: { element: 'TallyBadge', props: {}, children: ['three'] } },
    {
      id: BADGE,
      slot: 0,
      value: { element: 'b', props: { className: 'name' }, children: ['In', 'box'] },
    },
    { id: BADGE, slot: 1, value: 'and' },
    { id: ICON, slot: 'name', value: 'star' },
  ]);
});

// Failed while a plain object and an array were left out.
test('readCopy: a plain object and an array are read; what no code can write is not', () => {
  const { span } = badgeCopy({
    onPick: () => undefined,
    style: { color: 'red', on: () => 1, 'bad key': 1 },
    items: ['a', () => 1, undefined],
    wrap: drawn('span', { children: drawn(() => null) }),
    nameless: drawn(() => null),
    fragment: drawn(Symbol.for('react.fragment')),
    made: new Date(0),
    mark: Symbol('mark'),
    gone: undefined,
    nan: Number.NaN,
    far: Number.POSITIVE_INFINITY,
    long: 'x'.repeat(MAX_READ_TEXT + 1),
    edge: 'y'.repeat(MAX_READ_TEXT),
    '9lives': 'no',
    key: 'k',
    ref: 'r',
    children: [drawn(() => null), 'and', Number.NaN, 7],
  });
  assert.deepEqual(readCopy(node(span), READ_BOUNDS), [
    { id: BADGE, slot: 'style', value: { fields: { color: 'red' } } },
    { id: BADGE, slot: 'items', value: ['a', null, null] },
    { id: BADGE, slot: 'wrap', value: { element: 'span', props: {}, children: [null] } },
    { id: BADGE, slot: 'edge', value: 'y'.repeat(MAX_READ_TEXT) },
    { id: BADGE, slot: 1, value: 'and' },
    { id: BADGE, slot: 3, value: 7 },
    { id: ICON, slot: 'name', value: 'star' },
  ]);
});

// Failed while nothing nested was read, so there was no depth and no count to bound.
test('readCopy: a part past the depth reads as nothing, a value with too many parts is not read', () => {
  const loop: Record<string, unknown> = {};
  loop.self = loop;
  const { span } = badgeCopy({
    deep: [['a', ['past']]],
    loop,
    wide: ['a', 'b', 'c', 'd'],
    fits: ['a', 'b', 'c'],
    text: ['x'.repeat(MAX_READ_TEXT + 1)],
  });
  const reads = readCopy(node(span), { ...READ_BOUNDS, depth: 2, parts: 4 });
  assert.deepEqual(reads.slice(0, -1), [
    { id: BADGE, slot: 'deep', value: [['a', null]] },
    { id: BADGE, slot: 'loop', value: { fields: { self: { fields: {} } } } },
    { id: BADGE, slot: 'fits', value: ['a', 'b', 'c'] },
    { id: BADGE, slot: 'text', value: [null] },
  ]);
});

test('readCopy: never above the copy, nor beside it', () => {
  const { badge } = badgeCopy({ text: 'Ada' });
  const ids = readCopy(node(badge), READ_BOUNDS).map((read) => read.id);
  assert.ok(!ids.includes(LI) && !ids.includes(NEXT));
});

test('readCopy: the caps on the reads and on a child index', () => {
  const { span } = badgeCopy({ a: 1, b: 2, c: 3, children: ['p', 'q', 'r'] });
  assert.deepEqual(readCopy(node(span), { ...READ_BOUNDS, reads: 2 }), [
    { id: BADGE, slot: 'a', value: 1 },
    { id: BADGE, slot: 'b', value: 2 },
  ]);
  const children = readCopy(node(span), { ...READ_BOUNDS, child: 1 }).filter(
    (read) => typeof read.slot === 'number',
  );
  assert.deepEqual(
    children.map((read) => read.slot),
    [0, 1],
  );
});

test('readCopy: a node with no fiber reads nothing', () => {
  assert.deepEqual(readCopy({ className: 'x' }, READ_BOUNDS), []);
  assert.deepEqual(readCopy(undefined, READ_BOUNDS), []);
});

/** Three drawn rows of `Row` under a list, each with `props(key)`, and a plain item before them. */
function rows(props: (key: string) => Record<string, unknown>) {
  const list = fiber({ 'data-ks': 'sections/Roster:section/ul' }, { type: 'ul' });
  const made = ['m-1', 'm-2', 'm-3'].map((key) =>
    fiber({ 'data-ks': CALLER, ...props(key) }, { key, type: Row }),
  );
  link(list, fiber({ 'data-ks': 'sections/Roster:section/ul/li' }, { type: 'li' }), ...made);
  const pressed = badgeCopy({ text: 'Bo' });
  const second = made[1];
  if (second === undefined) throw new Error('no second row');
  link(second, pressed.li);
  return pressed.span;
}

test('readRow: the nearest keyed fiber, and the chain of its props that holds the key', () => {
  const span = rows((key) => ({ member: { id: key, name: 'Bo' }, dense: true }));
  assert.deepEqual(readRow(node(span), READ_BOUNDS), {
    key: 'm-2',
    read: ['member', 'id'],
    caller: CALLER,
  });
});

test('readRow: a chain is kept only when every drawn row agrees, the first of those that do', () => {
  const span = rows((key) => ({
    pick: { id: key === 'm-2' ? 'm-2' : 'other' },
    code: key,
    member: { id: key },
  }));
  assert.deepEqual(readRow(node(span), READ_BOUNDS)?.read, ['code']);
});

test('readRow: no row, no key a class can take, or no chain within the bounds: null', () => {
  const { span } = badgeCopy({ text: 'Ada' });
  assert.equal(readRow(node(span), READ_BOUNDS), null);
  assert.equal(readRow({}, READ_BOUNDS), null);
  const deep = rows((key) => ({ a: { b: { c: { d: { id: key } } } } }));
  assert.equal(readRow(node(deep), READ_BOUNDS), null);
  const dashed = rows((key) => ({ 'row-id': key }));
  assert.equal(readRow(node(dashed), READ_BOUNDS), null);
  const spaced = rows((key) => ({ id: key }));
  assert.equal(readRow(node(spaced), { ...READ_BOUNDS, key: /^[0-9]+$/ }), null);
});
