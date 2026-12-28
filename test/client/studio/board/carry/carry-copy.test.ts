import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CarryMessage } from '../../../../../client/studio/board/carry/carry.ts';
import type { EditorState } from '../../../../../client/studio/edit/store.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type { CopyRead } from '../../../../../src/shared/values/reads.ts';
import {
  A,
  B,
  carryOf,
  entry,
  HEADING,
  kinds,
  LINK,
  nextFrame,
  page,
  pointer,
  rows,
  settled,
  structure,
  stubPage,
} from './carry-page.ts';

stubPage();

/** The frame's `out` of one copy of a list element (FX4): copy `item` of a one-level list. */
const copyOut = (from: Frame, id: string, item: number): CarryMessage => ({
  ...carryOf(from, 'out', 410, 100),
  source: { kind: 'move', ids: [id], item, path: [item] },
});

test('one copy of a list comes out by its path: the spare shows that copy, its frame hides it', async () => {
  const p = page({ structure: rows });
  // Reports, the third row of the nav: its entry leaves the array, and the thing keeps it as home.
  p.carry.hear(p.a.frame, copyOut(p.a.frame, LINK, 2));
  assert.deepEqual(p.spare.shown, [[400, [LINK], 2]]);
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  assert.deepEqual(kinds(p.a.posted), [['carried', 'taken']]);
  const home = { anchor: LINK, place: 'after', path: [2] };
  const anchor = 'board/Link1:div';
  const thing = { op: 'addThing', name: 'Link1', x: 500, y: 300, box: 120, card: 400, home };
  const move = { op: 'moveElement', id: LINK, anchor, place: 'first', path: [2] };
  assert.deepEqual(p.lays, [[[thing, move], 'board.out.label']], 'as wide as the copy');
});

test('one copy of a list is measured in its card, so its thing is as wide while the spare loads', async () => {
  const p = page({ structure: rows });
  // The spare loads the build again after each build: it shows nothing yet.
  p.spare.size = null;
  p.carry.hear(p.a.frame, copyOut(p.a.frame, LINK, 2));
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  assert.deepEqual(p.located, [[p.a.frame.channel, LINK, 2]], 'the pressed copy, in its card');
  const [ops] = p.lays[0] ?? [];
  assert.deepEqual(ops?.[0], {
    op: 'addThing',
    name: 'Link1',
    x: 500,
    y: 300,
    box: 120,
    card: 400,
    home: { anchor: LINK, place: 'after', path: [2] },
  });
});

test('a part of a richer row stays in its page: nothing hides, nothing is given back', async () => {
  const p = page({ structure: rows }, 'refused');
  p.carry.hear(p.a.frame, copyOut(p.a.frame, HEADING, 1));
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  assert.deepEqual(kinds(p.a.posted), [['carried', 'dropped']]);
  const anchor = 'board/Heading1:div';
  const thing = { op: 'addThing', name: 'Heading1', x: 500, y: 300, box: 120, card: 400 };
  const move = { op: 'moveElement', id: HEADING, anchor, place: 'first', path: [1] };
  assert.deepEqual(p.lays[0], [[thing, move], 'board.out.label'], 'its thing has no home');
});

/** `count` copies of each id on the page, as the layers tree says. */
const drawn = (count: number, ...ids: string[]): EditorState['tree'] =>
  ids.map((id) => ({ id, parent: null, name: id, count }));

// Failed while a copy read its element's code first (`getSubtree`) and sent it, at most 20 000
// characters: the server reads the element the copy names.
test('an element drawn many times in no list of its file leaves as a copy by its id, and the note says so', async () => {
  let fetched = 0;
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  const shown: string[] = [];
  const note = {
    hidden: true,
    dataset: {} as Record<string, string>,
    set textContent(message: string) {
      shown.push(message);
    },
    append: () => undefined,
  };
  Object.assign(globalThis, {
    fetch: () => {
      fetched += 1;
      return Promise.resolve(Response.json({}));
    },
    setTimeout: () => 0,
  });
  try {
    const p = page({ tree: drawn(3, A) });
    Object.assign(p.ctx, { main: { querySelector: () => note } });
    p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
    await settled();
    // Alt is up the whole way: it is a copy all the same.
    window.dispatchEvent(pointer('pointerup', 500, 300, 0, false));
    await settled();
    await settled();
    assert.deepEqual(kinds(p.a.posted), [['carried', 'dropped']]);
    const thing = { op: 'addThing', name: 'Text1', x: 500, y: 300, box: 120, card: 400 };
    const put = { op: 'insertElement', anchor: 'board/Text1:div', place: 'first', of: A };
    assert.deepEqual(p.lays, [[[thing, put], 'board.copy.label']]);
    assert.deepEqual(shown, ['lists.done.copyOut']);
    assert.equal(fetched, 0, 'nothing is read first');
  } finally {
    Object.assign(globalThis, { fetch: realFetch, setTimeout: realTimeout });
  }
});

const ICON = `${A}/Icon`;
/** The structure with an icon inside A. */
const withIcon = {
  ...structure,
  elements: [...structure.elements, { ...entry(ICON), parent: A, component: 'Icon' }],
};
const READS: CopyRead[] = [
  { id: A, slot: 'tone', value: 'muted' },
  { id: ICON, slot: 'size', value: 16 },
  // B is beside A, and another file's component inside it is in no carried element.
  { id: B, slot: 'tone', value: 'loud' },
  { id: 'sections/Other:span', slot: 0, value: 'other' },
];

/** A carry `out` of A drawn three times with `reads`, let go on the board; the ops it lays. */
async function copiedOut(reads?: CopyRead[]) {
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  Object.assign(globalThis, {
    fetch: () => Promise.resolve(Response.json({})),
    setTimeout: () => 0,
  });
  try {
    const p = page({ tree: drawn(3, A), structure: withIcon });
    const note = { hidden: true, dataset: {}, textContent: '', append: () => undefined };
    Object.assign(p.ctx, { main: { querySelector: () => note } });
    const out = carryOf(p.a.frame, 'out', 410, 100);
    p.carry.hear(p.a.frame, reads === undefined ? out : { ...out, reads });
    await settled();
    window.dispatchEvent(pointer('pointerup', 500, 300, 0));
    await settled();
    await settled();
    return p.lays;
  } finally {
    Object.assign(globalThis, { fetch: realFetch, setTimeout: realTimeout });
  }
}

test("a copy carries the values of the pressed copy's own element and what is inside it", async () => {
  const lays = await copiedOut(READS);
  const put = lays[0]?.[0][1];
  assert.deepEqual(put, {
    op: 'insertElement',
    anchor: 'board/Text1:div',
    place: 'first',
    of: A,
    detached: {
      reads: [
        { id: A, slot: 'tone', value: 'muted' },
        { id: ICON, slot: 'size', value: 16 },
      ],
    },
  });
});

test('a copy without values, or with none of its own, is the copy it was', async () => {
  const none = await copiedOut();
  const elsewhere = await copiedOut(READS.filter((read) => read.id !== A && read.id !== ICON));
  for (const lays of [none, elsewhere]) {
    const put = lays[0]?.[0][1];
    assert.equal(put?.op, 'insertElement');
    assert.ok(put !== undefined && !('detached' in put));
  }
});

test('a move out of an element drawn once is a move, whatever values came with it', async () => {
  const once = page({ tree: drawn(1, A), structure: withIcon });
  once.carry.hear(once.a.frame, { ...carryOf(once.a.frame, 'out', 410, 100), reads: READS });
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  const [thing, move] = once.lays[0]?.[0] ?? [];
  assert.equal(thing?.op, 'addThing');
  assert.deepEqual(move, { op: 'moveElement', id: A, anchor: 'board/Text1:div', place: 'first' });
});

test('an element drawn once, and a row of a list, still move out as they did', async () => {
  const once = page({ tree: drawn(1, A) });
  once.carry.hear(once.a.frame, carryOf(once.a.frame, 'out', 410, 100));
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  assert.deepEqual(kinds(once.a.posted), [['carried', 'taken']]);
  assert.equal(once.lays[0]?.[1], 'board.out.label');
  // A row names its list: the server takes its entry out, whatever the page draws.
  const row = page({ structure: rows, tree: drawn(3, LINK) });
  row.carry.hear(row.a.frame, copyOut(row.a.frame, LINK, 2));
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  assert.deepEqual(kinds(row.a.posted), [['carried', 'taken']]);
  assert.equal(row.lays[0]?.[1], 'board.out.label');
});

/** A carry `out` of A, let go on the board, with `fetch` answering `answer`; the page and its note. */
async function carriedWith(
  answer: () => Response,
  state: Partial<EditorState>,
): Promise<{ lays: [EditOp[], string][]; shown: string[]; posted: unknown[] }> {
  const realFetch = globalThis.fetch;
  const realTimeout = globalThis.setTimeout;
  const shown: string[] = [];
  const note = {
    hidden: true,
    dataset: {} as Record<string, string>,
    set textContent(message: string) {
      shown.push(message);
    },
    append: () => undefined,
  };
  Object.assign(globalThis, { fetch: () => Promise.resolve(answer()), setTimeout: () => 0 });
  try {
    const p = page(state);
    Object.assign(p.ctx, { main: { querySelector: () => note } });
    p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
    await settled();
    window.dispatchEvent(pointer('pointerup', 500, 300, 0));
    await settled();
    await settled();
    return { lays: p.lays, shown, posted: kinds(p.a.posted) };
  } finally {
    Object.assign(globalThis, { fetch: realFetch, setTimeout: realTimeout });
  }
}

// Failed while a part that reads what its place gives it (a prop of a helper) stayed with a note.
test('an element whose move the server refuses leaves as a copy with its values', async () => {
  const p = page({ tree: drawn(1, A), structure: withIcon }, (ops) =>
    ops.some((op) => op.op === 'moveElement') ? 'refused' : 'applied',
  );
  p.carry.hear(p.a.frame, { ...carryOf(p.a.frame, 'out', 410, 100), reads: READS });
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  await settled();
  assert.deepEqual(
    p.lays.map(([ops, label]) => [ops[1]?.op, label]),
    [
      ['moveElement', 'board.out.label'],
      ['insertElement', 'board.copy.label'],
    ],
  );
  const put = p.lays[1]?.[0][1];
  assert.ok(put?.op === 'insertElement' && put.detached !== undefined);
  assert.equal(put.detached.reads.length, 2);
  // Its original stays: the frame shows it again.
  assert.deepEqual(
    p.a.posted.map((one) => [one.type, one.how]),
    [
      ['carried', 'taken'],
      ['drop-back', undefined],
    ],
  );
});

test('a part with no value to read leaves as a copy too when its move is refused', async () => {
  const p = page({ tree: drawn(1, A) }, (ops) =>
    ops.some((op) => op.op === 'moveElement') ? 'refused' : 'applied',
  );
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  await settled();
  const put = p.lays[1]?.[0][1];
  assert.ok(put?.op === 'insertElement');
  assert.deepEqual(put.detached, { reads: [] });
});

// Failed while an element that cannot move, drawn once, was carried as a move the server refuses.
test('an element that cannot move, drawn once, leaves as a copy', async () => {
  const stuck = {
    ...structure,
    elements: structure.elements.map((one) =>
      one.id === A ? { ...one, movable: 'in-expression' as const } : one,
    ),
  };
  const done = await carriedWith(() => Response.json({}), {
    tree: drawn(1, A),
    structure: stuck,
  });
  assert.deepEqual(done.posted, [['carried', 'dropped']]);
  const put = done.lays[0]?.[0][1];
  // It keeps its origin, though it read nothing: Put back writes it over the original.
  assert.deepEqual(put, {
    op: 'insertElement',
    anchor: 'board/Text1:div',
    place: 'first',
    of: A,
    detached: { reads: [] },
  });
  assert.equal(done.lays[0]?.[1], 'board.copy.label');
});

// Failed while a part of a table was never carried: nothing written, a note why.
test('a part of a table, drawn once, moves out as any element and no note shows', async () => {
  const table = {
    ...structure,
    elements: structure.elements.map((one) => (one.id === A ? { ...one, tag: 'td' } : one)),
  };
  const done = await carriedWith(() => Response.json({}), {
    tree: drawn(1, A),
    structure: table,
  });
  assert.deepEqual(done.posted, [['carried', 'taken']]);
  assert.deepEqual(done.shown, []);
  assert.deepEqual(
    done.lays[0]?.[0].map((op) => op.op),
    ['addThing', 'moveElement'],
  );
  assert.equal(done.lays[0]?.[1], 'board.out.label');
});

test('a copy let go on the board leaves its frame as it is: no hiding, nothing to give back', async () => {
  const p = page();
  p.carry.hear(p.a.frame, { ...carryOf(p.a.frame, 'out', 410, 100), alt: true });
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0, true));
  await settled();
  await settled();
  assert.deepEqual(kinds(p.a.posted), [['carried', 'dropped']]);
});

test('over another card the drag goes on there, and that card drops it: nothing on the board', async () => {
  const p = page();
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
  await settled();
  window.dispatchEvent(pointer('pointermove', 700, 100));
  nextFrame();
  window.dispatchEvent(pointer('pointermove', 710, 120));
  nextFrame();
  window.dispatchEvent(pointer('pointerup', 710, 120, 0));
  await settled();
  assert.deepEqual(kinds(p.b.posted), [
    ['start', 100, 100],
    ['move', 110, 120],
    ['end', 110, 120],
  ]);
  assert.deepEqual(p.b.posted[0]?.source, { kind: 'move', ids: [A] });
  assert.deepEqual(kinds(p.a.posted), [['carried', 'dropped']]);
  assert.deepEqual(p.edit, [], 'the edit card hears no drag');
  assert.deepEqual(p.lays, []);
  assert.deepEqual(p.heard.at(-1), ['end']);
  assert.equal(p.spare.hides, 1);
});

test('with Alt held a card is told a copy, and told again each time Alt changes over it', async () => {
  const p = page();
  p.carry.hear(p.a.frame, { ...carryOf(p.a.frame, 'out', 410, 100), alt: true });
  await settled();
  window.dispatchEvent(pointer('pointermove', 700, 100, 1, true));
  nextFrame();
  // Alt let go over the card: its drag starts there again as a move, where it is.
  window.dispatchEvent(pointer('pointermove', 710, 120, 1, false));
  nextFrame();
  // Held again as the pointer lets go: a copy, which that card's drop says.
  window.dispatchEvent(pointer('pointerup', 710, 120, 0, true));
  await settled();
  assert.deepEqual(kinds(p.b.posted), [
    ['start', 100, 100],
    ['start', 100, 100],
    ['move', 110, 120],
    ['start', 110, 120],
    ['end', 110, 120],
  ]);
  const copy = { kind: 'move', ids: [A], copy: true };
  const move = { kind: 'move', ids: [A] };
  assert.deepEqual(
    p.b.posted.map((one) => one.source),
    [copy, move, null, copy, null],
  );
  assert.deepEqual(kinds(p.a.posted), [['carried', 'dropped']]);
  assert.deepEqual(p.lays, [], 'that card writes the copy (`frame-drop.ts`)');
});
