import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  carriedAs,
  homeList,
  homeOf,
  inOps,
  isFixed,
  outOps,
  putBackOps,
  readsUnder,
  sourcesOf,
  thingsOut,
} from '../../../../../client/studio/edit/board/across.ts';
import type { EditorState } from '../../../../../client/studio/edit/store.ts';
import type { HomeGap, Thing } from '../../../../../src/shared/values/board.ts';

type Structure = NonNullable<EditorState['structure']>;
type Entry = Structure['elements'][number];

const entry = (id: string, parent: string | null, over: Partial<Entry> = {}): Entry => ({
  id,
  file: 'src/tsx/sections/Hero.tsx',
  line: 1,
  column: 1,
  tag: 'div',
  parent,
  hash: 'a'.repeat(64),
  text: null,
  props: [],
  component: null,
  movable: null,
  accepts: true,
  mixed: false,
  interactive: false,
  root: null,
  ...over,
});

const ROOT = 'sections/Hero:section';
const structure = {
  version: 1,
  folder: '',
  etags: {},
  elements: [
    entry(ROOT, null),
    entry(`${ROOT}/h1`, ROOT),
    entry(`${ROOT}/p`, ROOT),
    entry(`${ROOT}/div`, ROOT),
    entry(`${ROOT}/div/a`, `${ROOT}/div`),
    entry('board/Button1:div', null, { returned: true }),
    entry('board/Button1:div/p', 'board/Button1:div'),
    entry('board/Button1:div/p/span', 'board/Button1:div/p'),
    entry('board/Pair:div', null, { returned: true }),
    entry('board/Pair:div/p', 'board/Pair:div'),
    entry('board/Pair:div/a', 'board/Pair:div'),
  ],
  sections: [],
} as unknown as Structure;

const thing: Thing = { name: 'Button1', x: 10, y: 20, box: 320, card: 1280 };

// The owner's nav (FX4): Overview is a plain link, Customers, Plans and Reports the rows of a
// `.map` whose `li` holds only the link.
const NAV = 'sections/Nav:nav';
const LI = `${NAV}/ul/li`;
const LINK = `${LI}/Link`;
// The plans: a card per plan with its heading beside the list of its features.
const PLAN = 'sections/Pricing:section/Stack/Card';
const FEATURE = `${PLAN}/ul/li`;
// A row whose link sits in a `div` that holds only it, and one whose link has text beside it.
const TEAM = 'sections/Team:section/ul/li';
const NOTE = 'sections/Notes:section/ul/li';
// A row of a list over an array that is no literal of the file.
const ROWS = 'sections/Rows:section/ul/li';
const lists = {
  version: 1,
  folder: '',
  etags: {},
  elements: [
    entry(NAV, null),
    entry(`${NAV}/a`, NAV),
    entry(`${NAV}/ul`, NAV),
    entry(LI, `${NAV}/ul`, { lists: [LI], item: true, row: true }),
    entry(LINK, LI, { lists: [LI], component: 'Link', row: true }),
    entry(PLAN, 'sections/Pricing:section/Stack', { lists: [PLAN], item: true }),
    entry(`${PLAN}/Heading`, PLAN, { lists: [PLAN] }),
    entry(`${PLAN}/ul`, PLAN, { lists: [PLAN] }),
    entry(FEATURE, `${PLAN}/ul`, { lists: [PLAN, FEATURE], item: true, row: true }),
    entry(TEAM, 'sections/Team:section/ul', { lists: [TEAM], item: true, row: true }),
    entry(`${TEAM}/div`, TEAM, { lists: [TEAM], row: true }),
    entry(`${TEAM}/div/a`, `${TEAM}/div`, { lists: [TEAM], row: true }),
    entry(NOTE, 'sections/Notes:section/ul', { lists: [NOTE], item: true, mixed: true }),
    entry(`${NOTE}/a`, NOTE, { lists: [NOTE] }),
    entry(ROWS, 'sections/Rows:section/ul', { lists: [ROWS] }),
    entry(`${ROWS}/span`, ROWS, { lists: [ROWS] }),
  ],
  sections: [],
} as unknown as Structure;

test('homeOf: after the sibling before, else before the one after, else first in the parent', () => {
  assert.deepEqual(homeOf(`${ROOT}/p`, structure), { anchor: `${ROOT}/h1`, place: 'after' });
  assert.deepEqual(homeOf(`${ROOT}/h1`, structure), { anchor: `${ROOT}/p`, place: 'before' });
  assert.deepEqual(homeOf(`${ROOT}/div/a`, structure), {
    anchor: `${ROOT}/div`,
    place: 'first',
  });
  assert.equal(homeOf(ROOT, structure), null);
  assert.equal(homeOf('nothing', structure), null);
});

test('a part of a table goes out as a thing like any other', () => {
  const TABLE = `${ROOT}/table`;
  const CELL = `${TABLE}/tbody/tr/td`;
  const SHAPE = `${ROOT}/svg/g/polygon`;
  const parts = {
    ...structure,
    elements: [
      ...structure.elements,
      entry(TABLE, ROOT, { tag: 'table' }),
      entry(`${TABLE}/tbody`, TABLE, { tag: 'tbody' }),
      entry(`${TABLE}/tbody/tr`, `${TABLE}/tbody`, { tag: 'tr' }),
      entry(CELL, `${TABLE}/tbody/tr`, { tag: 'td' }),
      entry(`${CELL}.2`, `${TABLE}/tbody/tr`, { tag: 'td' }),
      entry(`${ROOT}/svg`, ROOT, { tag: 'svg' }),
      entry(`${ROOT}/svg/g`, `${ROOT}/svg`, { tag: 'g' }),
      entry(SHAPE, `${ROOT}/svg/g`, { tag: 'polygon' }),
    ],
  } as unknown as Structure;
  const [cell] = thingsOut({
    ids: [CELL],
    boxes: [{ x: 0, y: 0, width: 80, height: 24 }],
    at: { x: 40, y: 60 },
    card: 1280,
    copy: false,
    path: undefined,
    structure: parts,
    taken: [],
    placeAt: (point) => point,
  });
  assert.deepEqual(cell?.home, { anchor: `${CELL}.2`, place: 'before' });
  const cut: Thing = { ...thing, name: 'Td1' };
  assert.deepEqual(outOps([CELL], [cut], false, new Map(), undefined), [
    { op: 'addThing', name: 'Td1', x: 10, y: 20, box: 320, card: 1280 },
    { op: 'moveElement', id: CELL, anchor: 'board/Td1:div', place: 'first' },
  ]);
  // A shape of a drawing, and the cell, can move: neither is fixed.
  assert.equal(isFixed(CELL, parts), false);
  assert.equal(isFixed(SHAPE, parts), false);
});

test('isFixed: an element the server cannot move, which the structure says why', () => {
  const stuck = {
    ...structure,
    elements: [...structure.elements, entry(`${ROOT}/b`, ROOT, { movable: 'in-expression' })],
  } as unknown as Structure;
  assert.equal(isFixed(`${ROOT}/b`, stuck), true);
  assert.equal(isFixed(`${ROOT}/p`, stuck), false);
});

test("homeOf: a `.map`'s row or a condition's branch beside it is no place to stand by", () => {
  const UL = `${ROOT}/ul`;
  // `<ul><li>Overview</li>{LINKS.map(… <li>)}<p /> {open && <b />}</ul>`
  const list = {
    ...structure,
    elements: [
      entry(UL, ROOT),
      entry(`${UL}/li`, UL),
      entry(`${UL}/li.2`, UL, { movable: 'in-expression', lists: [`${UL}/li.2`] }),
      entry(`${UL}/p`, UL),
      entry(`${UL}/b`, UL, { movable: 'in-expression' }),
    ],
  } as unknown as Structure;
  // First in its parent, before the row: it goes first again.
  assert.deepEqual(homeOf(`${UL}/li`, list), { anchor: UL, place: 'first' });
  // Between the row and the branch: no sibling to stand by, and not at an edge.
  assert.equal(homeOf(`${UL}/p`, list), null);
  // Alone after its plain sibling's place gone: last of its parent.
  const last = { ...list, elements: list.elements.filter((one) => one.id !== `${UL}/b`) };
  assert.deepEqual(homeOf(`${UL}/p`, last), { anchor: UL, place: 'last' });
});

test("carriedAs: the nav's link and its row leave their list as the copy's entry", () => {
  assert.equal(carriedAs(LINK, [2], lists), 'row');
  assert.equal(carriedAs(LI, [2], lists), 'row');
  // A list inside a list: a feature is the row of its plan's list.
  assert.equal(carriedAs(FEATURE, [1, 1], lists), 'row');
});

test('carriedAs: a row root through elements that hold only the element is its row', () => {
  assert.equal(carriedAs(`${TEAM}/div/a`, [0], lists), 'row');
  assert.equal(carriedAs(`${TEAM}/div`, [0], lists), 'row');
});

test('carriedAs: a part of a richer row, or one with text beside it, goes as a copy', () => {
  assert.equal(carriedAs(`${PLAN}/Heading`, [1], lists), 'copy');
  assert.equal(carriedAs(`${PLAN}/ul`, [1], lists), 'copy');
  assert.equal(carriedAs(`${NOTE}/a`, [0], lists), 'copy');
});

test('carriedAs: a row of an array that is no literal of the file goes as a copy', () => {
  assert.equal(carriedAs(ROWS, [0], lists), 'copy');
  assert.equal(carriedAs(`${ROWS}/span`, [0], lists), 'copy');
});

test('carriedAs: an element in no list, or with no copy named, moves', () => {
  assert.equal(carriedAs(`${NAV}/a`, [0], lists), 'move');
  assert.equal(carriedAs(`${NAV}/a`, undefined, lists), 'move');
  // Several carried at once name no copy: they move as elements.
  assert.equal(carriedAs(LINK, undefined, lists), 'move');
  assert.equal(carriedAs('nothing', [0], lists), 'move');
});

test('outOps: a move adds the thing with its home and moves the element in, a copy inserts it', () => {
  const home = { anchor: `${ROOT}/h1`, place: 'after' } as const;
  const moved = outOps([`${ROOT}/p`], [{ ...thing, home }], false, new Map(), undefined);
  assert.deepEqual(moved, [
    { op: 'addThing', name: 'Button1', x: 10, y: 20, box: 320, card: 1280, home },
    { op: 'moveElement', id: `${ROOT}/p`, anchor: 'board/Button1:div', place: 'first' },
  ]);
  const sources = new Map([
    [`${ROOT}/p`, { source: '<p>Hi</p>', file: 'src/tsx/sections/Hero.tsx' }],
  ]);
  assert.deepEqual(outOps([`${ROOT}/p`], [thing], true, sources, undefined), [
    { op: 'addThing', name: 'Button1', x: 10, y: 20, box: 320, card: 1280 },
    {
      op: 'insertElement',
      anchor: 'board/Button1:div',
      place: 'first',
      source: '<p>Hi</p>',
      from: 'src/tsx/sections/Hero.tsx',
    },
  ]);
  // A copy with no source is left out.
  assert.deepEqual(outOps([`${ROOT}/p`], [thing], true, new Map(), undefined), []);
});

test('outOps: one copy of a list goes with its path, moved or copied', () => {
  const home = { anchor: LINK, place: 'after' as const, path: [2] };
  const link: Thing = { ...thing, name: 'Link1', home };
  const anchor = 'board/Link1:div';
  assert.deepEqual(outOps([LINK], [link], false, new Map(), [2]), [
    { op: 'addThing', name: 'Link1', x: 10, y: 20, box: 320, card: 1280, home },
    { op: 'moveElement', id: LINK, anchor, place: 'first', path: [2] },
  ]);
  const file = 'src/tsx/sections/Nav.tsx';
  const sources = new Map([[LINK, { source: '<Link href={item.href} />', file }]]);
  const [, insert] = outOps([LINK], [{ ...thing, name: 'Link1' }], true, sources, [2]);
  assert.deepEqual(insert, {
    op: 'insertElement',
    anchor,
    place: 'first',
    source: '<Link href={item.href} />',
    from: file,
    path: [2],
  });
});

test('outOps: a copy with values of its own goes detached from its original; without, as before', () => {
  const file = 'src/tsx/sections/roster/RosterRow.tsx';
  const badge = 'sections/roster/RosterRow:li/Badge';
  const sources = new Map([[badge, { source: '<Badge text={label} />', file }]]);
  const reads = [{ id: badge, slot: 'text', value: 'Ada' }];
  const things = [{ ...thing, name: 'Badge1' }];
  const kept = new Map([[badge, { detached: reads, around: [] }]]);
  const [, insert] = outOps([badge], things, true, sources, undefined, kept);
  assert.deepEqual(insert, {
    op: 'insertElement',
    anchor: 'board/Badge1:div',
    place: 'first',
    source: '<Badge text={label} />',
    from: file,
    detached: { of: badge, reads },
  });
  const plain = outOps([badge], things, true, sources, undefined);
  assert.deepEqual(outOps([badge], things, true, sources, undefined, new Map()), plain);
  assert.ok(plain.every((op) => !('detached' in op) && !('around' in op)));
  // A move is a move, whatever its own values were.
  const moved = outOps([badge], things, false, new Map(), undefined, kept);
  assert.deepEqual(moved, outOps([badge], things, false, new Map(), undefined));
});

test('a fixed element is sent as a copy that keeps its origin', () => {
  const b = `${ROOT}/b`;
  const stuck = {
    ...structure,
    elements: [...structure.elements, entry(b, ROOT, { movable: 'in-expression' })],
  } as unknown as Structure;
  const sources = new Map([[b, { source: '<b>Hi</b>', file: 'src/tsx/sections/Hero.tsx' }]]);
  const reads = readsUnder([b], [], stuck);
  assert.deepEqual([...reads], [[b, { detached: [], around: [] }]]);
  const [, insert] = outOps([b], [thing], true, sources, undefined, reads);
  assert.deepEqual(insert, {
    op: 'insertElement',
    anchor: 'board/Button1:div',
    place: 'first',
    source: '<b>Hi</b>',
    from: 'src/tsx/sections/Hero.tsx',
    detached: { of: b, reads: [] },
  });
});

test('an element that can move, with no reads, stays a plain copy', () => {
  const p = `${ROOT}/p`;
  const sources = new Map([[p, { source: '<p>Hi</p>', file: 'src/tsx/sections/Hero.tsx' }]]);
  const reads = readsUnder([p], [], structure);
  assert.deepEqual([...reads], [[p, { around: [] }]]);
  assert.deepEqual(
    outOps([p], [thing], true, sources, undefined, reads),
    outOps([p], [thing], true, sources, undefined),
  );
});

test("reads of ancestors go to around, the subtree's to detached", () => {
  const a = `${ROOT}/div/a`;
  const reads = [
    { id: `${ROOT}/div`, slot: 'tone', value: 'muted' },
    { id: ROOT, slot: 'size', value: 'small' },
    { id: a, slot: 'href', value: '/a' },
    // A sibling of the carried element, and another file's element: neither.
    { id: `${ROOT}/h1`, slot: 0, value: 'Head' },
    { id: 'sections/Other:div/b', slot: 0, value: 'other file' },
  ];
  const under = readsUnder([a], reads, structure);
  const around = [
    { id: `${ROOT}/div`, slot: 'tone', value: 'muted' },
    { id: ROOT, slot: 'size', value: 'small' },
  ];
  const own = [{ id: a, slot: 'href', value: '/a' }];
  assert.deepEqual([...under], [[a, { detached: own, around }]]);
  const anchor = 'board/Button1:div';
  const [, moved] = outOps([a], [thing], false, new Map(), undefined, under);
  assert.deepEqual(moved, { op: 'moveElement', id: a, anchor, place: 'first', around });
  const file = 'src/tsx/sections/Hero.tsx';
  const sources = new Map([[a, { source: '<a href={href} />', file }]]);
  const [, copied] = outOps([a], [thing], true, sources, undefined, under);
  assert.deepEqual(copied, {
    op: 'insertElement',
    anchor,
    place: 'first',
    source: '<a href={href} />',
    from: file,
    detached: { of: a, reads: own },
    around,
  });
});

test('readsUnder: each carried element keeps the values of itself and of what is inside it', () => {
  const p = `${ROOT}/p`;
  const span = 'board/Button1:div/p/span';
  const reads = [
    { id: `${ROOT}/div/a`, slot: 'href', value: '/a' },
    { id: p, slot: 'title', value: 'Hi' },
    { id: `${ROOT}/h1`, slot: 0, value: 'Head' },
    { id: 'sections/Other:div/b', slot: 0, value: 'other file' },
    { id: `${ROOT}/div`, slot: 'hidden', value: false },
    { id: span, slot: 0, value: 'in' },
  ];
  const under = readsUnder([`${ROOT}/div`, p, 'board/Button1:div/p'], reads, structure);
  assert.deepEqual(
    [...under],
    [
      [
        `${ROOT}/div`,
        {
          detached: [
            { id: `${ROOT}/div/a`, slot: 'href', value: '/a' },
            { id: `${ROOT}/div`, slot: 'hidden', value: false },
          ],
          around: [],
        },
      ],
      [p, { detached: [{ id: p, slot: 'title', value: 'Hi' }], around: [] }],
      ['board/Button1:div/p', { detached: [{ id: span, slot: 0, value: 'in' }], around: [] }],
    ],
  );
});

test('inOps: a move takes the thing away when its elements were every child of its root', () => {
  const slot = { anchor: `${ROOT}/h1`, place: 'after' } as const;
  const only = 'board/Button1:div/p';
  assert.deepEqual(inOps(thing, [only], slot, structure), [
    { op: 'moveElement', id: only, ...slot },
    { op: 'removeThing', name: 'Button1' },
  ]);
  // An element deeper in the thing, and one of two children, leave the thing on the board.
  assert.deepEqual(inOps(thing, ['board/Button1:div/p/span'], slot, structure), [
    { op: 'moveElement', id: 'board/Button1:div/p/span', ...slot },
  ]);
  const pair = { ...thing, name: 'Pair' };
  assert.deepEqual(inOps(pair, ['board/Pair:div/p'], slot, structure), [
    { op: 'moveElement', id: 'board/Pair:div/p', ...slot },
  ]);
  // Both children (a thing dragged in by its name): in their order, the next after the one before.
  assert.deepEqual(inOps(pair, ['board/Pair:div/p', 'board/Pair:div/a'], slot, structure), [
    { op: 'moveElement', id: 'board/Pair:div/p', ...slot },
    { op: 'moveElement', id: 'board/Pair:div/a', anchor: 'board/Pair:div/p', place: 'after' },
    { op: 'removeThing', name: 'Pair' },
  ]);
});

test('sourcesOf keeps the code and the file of each element the server answered', () => {
  const file = 'src/tsx/sections/Hero.tsx';
  const body = { id: `${ROOT}/p`, file, hash: 'a'.repeat(16), source: '<p/>' };
  const sources = sourcesOf([
    { ok: true, status: 200, body },
    { ok: false, status: 404, code: 'EDIT_NOT_FOUND' },
  ]);
  assert.deepEqual([...sources], [[`${ROOT}/p`, { source: '<p/>', file }]]);
});

test('putBackOps is null with no home and when the anchor is gone', () => {
  const home = { anchor: `${ROOT}/h1`, place: 'after' } as const;
  const id = 'board/Button1:div/p';
  assert.deepEqual(putBackOps({ ...thing, home }, id, structure), [
    { op: 'moveElement', id, ...home },
    { op: 'removeThing', name: 'Button1' },
  ]);
  assert.equal(putBackOps(thing, id, structure), null);
  assert.equal(
    putBackOps({ ...thing, home: { anchor: 'gone', place: 'after' } }, id, structure),
    null,
  );
});

test('putBackOps sends the copy its home names, with the thing going away', () => {
  const root = 'board/Link1:div';
  const id = `${root}/Link`;
  const board = {
    ...lists,
    elements: [...lists.elements, entry(root, null, { returned: true }), entry(id, root)],
  };
  const home = { anchor: LINK, place: 'after' as const, path: [2] };
  const back: Thing = { ...thing, name: 'Link1', home };
  assert.deepEqual(putBackOps(back, id, board), [
    { op: 'moveElement', id, anchor: LINK, place: 'after', path: [2] },
    { op: 'removeThing', name: 'Link1' },
  ]);
});

test('Put back of a thing with held moves the held element home and removes the thing', () => {
  // `<div><Shelf size="small"><p /></Shelf></div>`: the thing stands its `p` in its ancestor.
  const root = 'board/Shelf1:div';
  const shelf = `${root}/Shelf`;
  const held = `${shelf}/p`;
  const stood = {
    ...structure,
    elements: [
      ...structure.elements,
      entry(root, null, { returned: true }),
      entry(shelf, root, { component: 'Shelf' }),
      entry(held, shelf, { tag: 'p' }),
    ],
  } as unknown as Structure;
  const home = { anchor: `${ROOT}/h1`, place: 'after' } as const;
  const back: Thing = { ...thing, name: 'Shelf1', home, held };
  assert.deepEqual(putBackOps(back, held, stood), [
    { op: 'moveElement', id: held, ...home },
    { op: 'removeThing', name: 'Shelf1' },
  ]);
  // The skeleton holds another element beside the held one: the thing stays on the board.
  const more = {
    ...stood,
    elements: [...stood.elements, entry(`${shelf}/a`, shelf, { tag: 'a' })],
  } as unknown as Structure;
  assert.deepEqual(putBackOps(back, held, more), [{ op: 'moveElement', id: held, ...home }]);
  // A prop's element is part of the ancestor's tag the skeleton keeps, not something held beside.
  const prop = {
    ...stood,
    elements: [...stood.elements, entry(`${shelf}/Button`, shelf, { root: 'slot' })],
  } as unknown as Structure;
  assert.deepEqual(putBackOps(back, held, prop), [
    { op: 'moveElement', id: held, ...home },
    { op: 'removeThing', name: 'Shelf1' },
  ]);
});

test('putBackOps sends the whitespace the element left with, on its side (plan 31)', () => {
  const id = 'board/Button1:div/p';
  const gaps: HomeGap[] = [{ before: '\n\n      ' }, { after: ' ' }];
  for (const gap of gaps) {
    const home = { anchor: `${ROOT}/h1`, place: 'after' as const, gap };
    assert.deepEqual(putBackOps({ ...thing, home }, id, structure), [
      { op: 'moveElement', id, anchor: `${ROOT}/h1`, place: 'after', gap },
      { op: 'removeThing', name: 'Button1' },
    ]);
  }
});

test("putBackOps sends the names the page's kit import held, as the home keeps them", () => {
  const id = 'board/Button1:div/p';
  const imported = ['Text', 'Select', 'Badge'];
  const home = { anchor: `${ROOT}/h1`, place: 'after' as const, imported };
  assert.deepEqual(putBackOps({ ...thing, home }, id, structure), [
    { op: 'moveElement', id, anchor: `${ROOT}/h1`, place: 'after', imported },
    { op: 'removeThing', name: 'Button1' },
  ]);
});

test('homeList: the root of the list around a home that names a copy', () => {
  const home = { anchor: LINK, place: 'after' as const, path: [2] };
  assert.equal(homeList({ ...thing, home }, lists), LI);
  // A home beside its siblings has no list; nor has a thing with no home, or a gone anchor.
  assert.equal(homeList({ ...thing, home: { anchor: LINK, place: 'after' } }, lists), undefined);
  assert.equal(homeList(thing, lists), undefined);
  assert.equal(homeList({ ...thing, home: { ...home, anchor: 'gone' } }, lists), undefined);
});

test('thingsOut: a copy of a list that leaves its array keeps that copy as its home', () => {
  const out = (id: string, path: readonly number[] | undefined, copy = false) =>
    thingsOut({
      ids: [id],
      boxes: [{ x: 0, y: 0, width: 96.4, height: 24 }],
      at: { x: 40, y: 60 },
      card: 1280,
      copy,
      path,
      structure: lists,
      taken: [],
      placeAt: (point) => point,
    })[0];
  assert.deepEqual(out(LINK, [2])?.home, { anchor: LINK, place: 'after', path: [2] });
  // Never a fraction narrower than the element: its text keeps its lines on the board.
  assert.equal(out(LINK, [2])?.box, 97);
  assert.equal(out(LINK, [2])?.name, 'Link1');
  // A part of a richer row stays in the page: no home. With Alt, a copy has none either.
  assert.equal(out(`${PLAN}/Heading`, [1])?.home, undefined);
  assert.equal(out(LINK, [2], true)?.home, undefined);
  // An element in no list keeps where it stood among its siblings.
  assert.deepEqual(out(`${NAV}/a`, undefined)?.home, { anchor: `${NAV}/ul`, place: 'before' });
});
