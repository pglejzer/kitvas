// What the frame reads of one drawn copy (`copy-reads.ts`): the values its props had, for a
// detached copy on the board, and the row it is in, for a change in that row only. The renderer's
// fibers are plain objects here, hung on a plain node under a key as the renderer names it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readAround, readCopy, readRow } from '../../../../client/frame/edit/copy-reads.ts';
import { READ_BOUNDS } from '../../../../client/frame/edit/items.ts';
import { isReadValue, MAX_READ_TEXT } from '../../../../src/shared/values/reads.ts';

type Fiber = {
  key: string | null;
  type: unknown;
  elementType: unknown;
  memoizedProps: unknown;
  return: Fiber | null;
  child: Fiber | null;
  sibling: Fiber | null;
};

/** A fiber with `props`; its `return`, `child` and `sibling` are hung by `link`. */
const fiber = (props: Record<string, unknown>, over: Partial<Fiber> = {}): Fiber => ({
  key: null,
  type: 'div',
  elementType: 'type' in over ? over.type : 'div',
  memoizedProps: props,
  return: null,
  child: null,
  sibling: null,
  ...over,
});

/** A text the renderer drew: its fiber has no type and the string for its props. */
const text = (value: string): Fiber => fiber({}, { type: null, memoizedProps: value });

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
  return { li, badge, span, icon };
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

test('readCopy: a component that hands its id on through others of its own reads as the draft wrote it', () => {
  const { li, badge, span } = badgeCopy({ text: 'Ada' });
  // As a component drawn by another framework's code stands: layers with no id between the two.
  const inner = fiber({ instance: 7 }, { type: Row });
  const outer = fiber({ setup: true }, { type: Row });
  link(inner, span);
  link(outer, inner);
  link(badge, outer);
  assert.deepEqual(readCopy(node(span), READ_BOUNDS)[0], { id: BADGE, slot: 'text', value: 'Ada' });
  // Never past another element: the row around it has the class of its own.
  assert.ok(readCopy(node(span), READ_BOUNDS).every((read) => read.id !== LI));
  assert.equal(readCopy(node(li), READ_BOUNDS)[0]?.id, LI);
});

test('readCopy: a component another framework draws reads as the draft wrote it, not as it is drawn', () => {
  const span = fiber({ 'data-ks': BADGE, class: 'badge' }, { type: 'span' });
  const written = { 'data-ks': BADGE, text: 'Ada', icon: drawn(SparkIcon) };
  const badge = fiber({ vnode: { type: {} }, 'data-ks-written': written }, { type: Badge });
  const row = fiber({ vnode: {}, 'data-ks-written': { 'data-ks': LI, wide: true } }, { type: Row });
  link(badge, span);
  link(row, badge);
  assert.deepEqual(readCopy(node(span), READ_BOUNDS), [
    { id: BADGE, slot: 'text', value: 'Ada' },
    { id: BADGE, slot: 'icon', value: { element: 'SparkIcon', props: {}, children: [] } },
  ]);
  assert.deepEqual(readAround(node(span), READ_BOUNDS), [{ id: LI, slot: 'wide', value: true }]);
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
    children: Object.freeze([drawn('b', { className: 'name', children: ['In', 'box'] }), 'and']),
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

// Failed while the first row of the list was read as the whole child: a copy lost the others.
test('readCopy: a list that is an only child reads as one child; the renderer freezes the children code writes one by one', () => {
  const rows = [drawn('li', { children: 'Oslo' }), drawn('li', { children: 'Bergen' })];
  const { span } = badgeCopy({ children: rows });
  assert.deepEqual(readCopy(node(span), READ_BOUNDS)[0], {
    id: BADGE,
    slot: 0,
    value: [
      { element: 'li', props: {}, children: ['Oslo'] },
      { element: 'li', props: {}, children: ['Bergen'] },
    ],
  });
});

// Failed while a plain object and an array were left out.
test('readCopy: a plain object and an array are read; what no code can write is not', () => {
  const { span } = badgeCopy({
    onPick: () => undefined,
    style: { color: 'red', on: () => 1, 'bad key': 1 },
    items: ['a', () => 1, undefined],
    // An element with no name that was never drawn: nothing was drawn for it in the page either.
    wrap: drawn('span', { children: drawn(() => null) }),
    nameless: drawn(() => null),
    made: new Date(0),
    mark: Symbol('mark'),
    gone: undefined,
    nan: Number.NaN,
    far: Number.POSITIVE_INFINITY,
    '9lives': 'no',
    key: 'k',
    ref: 'r',
    children: Object.freeze([drawn(() => null), 'and', Number.NaN, 7]),
  });
  assert.deepEqual(readCopy(node(span), READ_BOUNDS), [
    { id: BADGE, slot: 'style', value: { fields: { color: 'red' } } },
    { id: BADGE, slot: 'items', value: ['a', null, null] },
    { id: BADGE, slot: 'wrap', value: { element: 'span', props: {}, children: [null] } },
    { id: BADGE, slot: 1, value: 'and' },
    { id: BADGE, slot: 3, value: 7 },
    { id: ICON, slot: 'name', value: 'star' },
  ]);
});

/** A function with no name, as a call makes one. */
const unnamed = (): (() => null) => () => null;

function TrailIcon(): null {
  return null;
}

function Frame(): null {
  return null;
}

/** The renderer's wrappers of a function: one that skips a render, one that hands a ref on. */
const skips = (type: unknown) => ({ $$typeof: Symbol.for('react.memo'), type, compare: null });
const hands = (render: unknown) => ({ $$typeof: Symbol.for('react.forward_ref'), render });

// Failed while a type with no name of its own was left out: a wrapped function, one made by a
// call, a fragment. The copy draws what the page drew, with no name to bind.
test('readCopy: an element with no name reads as the tags it drew, a wrapper as the name inside', () => {
  const icon = drawn(unnamed(), { size: 16 });
  const pair = drawn(unnamed());
  const Glyph = unnamed();
  const copy = badgeCopy({
    icon,
    pair,
    first: drawn(Glyph, { tone: 'one' }),
    second: drawn(Glyph, { tone: 'two' }),
    fragment: drawn(Symbol.for('react.fragment'), {
      children: [drawn('b', { children: 'x' }), 'y'],
    }),
    memoed: drawn(skips(SparkIcon), { size: 12 }),
    forwarded: drawn(hands(TrailIcon)),
    both: drawn(skips(hands(TrailIcon))),
  });
  // What the badge drew of them: the icon through a named component of its own, the pair as two
  // parts, and each glyph by a fiber whose props are another object of the same values.
  const path = fiber({ d: 'M0 0h16' }, { type: 'path' });
  const svg = fiber(
    { viewBox: '0 0 16 16', children: drawn('path', { d: 'M0 0h16' }) },
    { type: 'svg' },
  );
  const framed = link(fiber({}, { type: Frame }), link(svg, path));
  const drewIcon = link(fiber(icon.props, { type: icon.type }), framed);
  const dot = fiber({ className: 'dot' }, { type: 'i' });
  const drewPair = link(fiber(pair.props, { type: pair.type }), dot, text('two'));
  const glyph = (tone: string) =>
    link(fiber({ tone }, { type: Glyph }), fiber({ className: tone }, { type: 'i' }));
  link(copy.span, copy.icon, drewIcon, drewPair, glyph('one'), glyph('two'));
  const tag = (element: string, props: Record<string, unknown> = {}, children: unknown[] = []) => ({
    element,
    props,
    children,
  });
  assert.deepEqual(readCopy(node(copy.span), READ_BOUNDS), [
    {
      id: BADGE,
      slot: 'icon',
      value: tag('svg', { viewBox: '0 0 16 16' }, [tag('path', { d: 'M0 0h16' })]),
    },
    { id: BADGE, slot: 'pair', value: [tag('i', { className: 'dot' }), 'two'] },
    // The first fiber of the type not yet taken, in the order drawn.
    { id: BADGE, slot: 'first', value: tag('i', { className: 'one' }) },
    { id: BADGE, slot: 'second', value: tag('i', { className: 'two' }) },
    { id: BADGE, slot: 'fragment', value: [tag('b', {}, ['x']), 'y'] },
    { id: BADGE, slot: 'memoed', value: tag('SparkIcon', { size: 12 }) },
    { id: BADGE, slot: 'forwarded', value: tag('TrailIcon') },
    { id: BADGE, slot: 'both', value: tag('TrailIcon') },
    { id: ICON, slot: 'name', value: 'star' },
  ]);
});

function CheckMark(): null {
  return null;
}

/** An element of `CheckMark` and the fiber the page drew it by: a drawing with one shape. */
function checkDrawn(props: Record<string, unknown>) {
  const element = drawn(CheckMark, props);
  const svg = fiber({ viewBox: '0 0 8 8' }, { type: 'svg' });
  const path = fiber({ d: 'M1 1h6' }, { type: 'path' });
  const drew = link(fiber(element.props, { type: CheckMark }), link(svg, path));
  return { element, drew };
}

const CHECK_DRAWN = {
  element: 'svg',
  props: { viewBox: '0 0 8 8' },
  children: [{ element: 'path', props: { d: 'M1 1h6' }, children: [] }],
};

// Failed while a named element read only its name: one the place cannot bind was written `null`.
test('readCopy: a named element comes with what the page drew for it, its own parts aside', () => {
  const one = checkDrawn({ size: 16 });
  const many = Array.from({ length: 20 }, (_, at) => checkDrawn({ tone: `t${at}` }));
  const copy = badgeCopy({ icon: one.element, icons: many.map((check) => check.element) });
  link(copy.span, copy.icon, one.drew, ...many.map((check) => check.drew));
  const reads = readCopy(node(copy.span), READ_BOUNDS);
  assert.deepEqual(reads[0], {
    id: BADGE,
    slot: 'icon',
    value: { element: 'CheckMark', props: { size: 16 }, children: [], drawn: CHECK_DRAWN },
  });
  // Twenty named elements still read as one value, each with its own drawing.
  assert.deepEqual(reads[1], {
    id: BADGE,
    slot: 'icons',
    value: many.map((_, at) => ({
      element: 'CheckMark',
      props: { tone: `t${at}` },
      children: [],
      drawn: CHECK_DRAWN,
    })),
  });
  assert.ok(reads.every((read) => isReadValue(read.value)));
});

// The skeleton a thing stands its element in writes its ancestors' props as the page had them.
const PANEL = 'sections/Panel';
const SHELF = `${PANEL}:Shelf`;
const LIST = `${SHELF}/ul`;
const ITEM = `${LIST}/li`;

function Shelf(): null {
  return null;
}

function Panel(): null {
  return null;
}

/** An item in a list in a shelf of the panel's own function, the panel drawn by a page. */
function shelved() {
  const page = fiber({ 'data-ks': 'sections/Page:main/Panel', open: true }, { type: Panel });
  const shelf = fiber(
    { 'data-ks': SHELF, size: 'small', gap: 4, onPick: () => undefined },
    { type: Shelf },
  );
  // The shelf hands its id to its own root, whose props are the component's, not the draft's.
  const root = fiber({ 'data-ks': SHELF, className: 'shelf' });
  // Its children are the path the thing keeps, not a prop to write.
  const list = fiber(
    { 'data-ks': LIST, role: 'list', key: 'k', ref: 'r', children: drawn('li', {}) },
    { type: 'ul' },
  );
  const item = fiber({ 'data-ks': ITEM, className: 'item', children: 'One' }, { type: 'li' });
  link(page, link(shelf, link(root, link(list, item))));
  return { item, shelf };
}

test("readAround: each ancestor's props of the same file, nearest first, with functions left out", () => {
  const { item, shelf } = shelved();
  assert.deepEqual(readAround(node(item), READ_BOUNDS), [
    { id: LIST, slot: 'role', value: 'list' },
    { id: SHELF, slot: 'size', value: 'small' },
    { id: SHELF, slot: 'gap', value: 4 },
  ]);
  // Inside the cap on the reads; nothing around a root of the function, nor around no fiber.
  assert.deepEqual(readAround(node(item), { ...READ_BOUNDS, reads: 2 }), [
    { id: LIST, slot: 'role', value: 'list' },
    { id: SHELF, slot: 'size', value: 'small' },
  ]);
  assert.deepEqual(readAround(node(shelf), READ_BOUNDS), []);
  assert.deepEqual(readAround({ className: 'x' }, READ_BOUNDS), []);
});

// Failed while a string over 500 characters was left out, so its place was written `null`.
test('readCopy: a long string is read, up to the total of the strings of one carry', () => {
  const note = 'n'.repeat(600);
  assert.deepEqual(readCopy(node(badgeCopy({ note }).span), READ_BOUNDS).slice(0, 1), [
    { id: BADGE, slot: 'note', value: note },
  ]);
  assert.deepEqual(
    readCopy(node(badgeCopy({ edge: 'y'.repeat(MAX_READ_TEXT) }).span), READ_BOUNDS).slice(0, 1),
    [{ id: BADGE, slot: 'edge', value: 'y'.repeat(MAX_READ_TEXT) }],
  );
  const long = badgeCopy({ long: 'x'.repeat(MAX_READ_TEXT + 1) });
  assert.deepEqual(
    readCopy(node(long.span), READ_BOUNDS).map((read) => read.slot),
    ['name'],
  );
});

// Failed while each string was bounded alone: a carry of many long ones passed what it may send.
test('readCopy and readAround: a string longer than what is left of the total is left out', () => {
  const { span } = badgeCopy({
    a: 'a'.repeat(600),
    b: 'b'.repeat(500),
    list: ['p'.repeat(300), 'q'.repeat(300)],
    c: 'c'.repeat(100),
  });
  // The icon's name finds nothing left.
  assert.deepEqual(readCopy(node(span), { ...READ_BOUNDS, text: 1000 }), [
    { id: BADGE, slot: 'a', value: 'a'.repeat(600) },
    { id: BADGE, slot: 'list', value: ['p'.repeat(300), null] },
    { id: BADGE, slot: 'c', value: 'c'.repeat(100) },
  ]);
  // The ancestors are read in what the copy left: here six characters, so `small` is not.
  const { item } = shelved();
  assert.deepEqual(readAround(node(item), { ...READ_BOUNDS, text: 6 }), [
    { id: LIST, slot: 'role', value: 'list' },
    { id: SHELF, slot: 'gap', value: 4 },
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
  const { span } = badgeCopy({ a: 1, b: 2, c: 3, children: Object.freeze(['p', 'q', 'r']) });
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
