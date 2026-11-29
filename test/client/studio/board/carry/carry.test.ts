import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import type { CarryPhase } from '../../../../../client/channel/structure-protocol.ts';
import type { BoardView } from '../../../../../client/studio/board/board.ts';
import {
  type BoardCarry,
  type BoardCarryDeps,
  type CarryMessage,
  type CarryPart,
  carryPart,
  mountCarry,
} from '../../../../../client/studio/board/carry/carry.ts';
import { standIn } from '../../../../../client/studio/board/carry/drawn.ts';
import type { Spare } from '../../../../../client/studio/board/carry/spare.ts';
import type { Box, Point } from '../../../../../client/studio/canvas/zoom.ts';
import { type Home, thingsOut } from '../../../../../client/studio/edit/board/across.ts';
import type { EditorContext } from '../../../../../client/studio/edit/context.ts';
import type { EditorState } from '../../../../../client/studio/edit/store.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';
import type { EditOp } from '../../../../../src/edit/index.ts';
import type { EditOutcome } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import type {
  Structure,
  StructureEntry,
} from '../../../../../src/studio/api/edit/structure-schemas.ts';

/** An element that keeps its style and its children: the spare's picture, a figure, an image. */
class Picture {
  className = '';
  alt = '';
  src = '';
  readonly style: Record<string, string> = {};
  readonly children: Picture[] = [];
  parent: Picture | null = null;
  append(child: Picture): void {
    child.parent = this;
    this.children.push(child);
  }
  remove(): void {
    const at = this.parent?.children.indexOf(this) ?? -1;
    if (at >= 0) this.parent?.children.splice(at, 1);
    this.parent = null;
  }
}

const saved = {
  window: globalThis.window,
  document: globalThis.document,
  requestAnimationFrame: globalThis.requestAnimationFrame,
  cancelAnimationFrame: globalThis.cancelAnimationFrame,
};
let frames: (() => void)[] = [];

beforeEach(() => {
  frames = [];
  Object.assign(globalThis, {
    window: new EventTarget(),
    document: { createElement: () => new Picture(), getElementById: () => null },
    requestAnimationFrame: (run: () => void) => frames.push(run),
    cancelAnimationFrame: () => undefined,
  });
});
afterEach(() => {
  Object.assign(globalThis, saved);
});

/** Runs the frames asked for so far. */
function nextFrame(): void {
  const due = frames;
  frames = [];
  for (const run of due) run();
}

/** Lets every promise that is due settle. */
const settled = (): Promise<void> => new Promise((done) => setImmediate(done));

const NONE = { free: false, axis: false };

// The board's side.

type Heard = unknown[];

/** What a carry borrows of the board, over plain boxes, with the lead frame at (50, 60). */
function lent(boxes: Record<string, Box>): { deps: BoardCarryDeps; heard: Heard[] } {
  const heard: Heard[] = [];
  const deps: BoardCarryDeps = {
    lift: () => heard.push(['lift']),
    draw: (places) => heard.push(['draw', Object.fromEntries(places)]),
    drop: (names, places) =>
      heard.push(['drop', [...names], places === null ? null : Object.fromEntries(places)]),
    zoom: () => 1,
    boxes: () => new Map(Object.entries(boxes)),
    selected: () => ['Other'],
    tokens: () => [],
    cards: () => [],
    sections: () => [],
    guides: { show: () => heard.push(['show']), clear: () => heard.push(['clear']) },
    origin: () => ({ x: 50, y: 60 }),
  };
  return { deps, heard };
}

test('a picture goes with the pointer by its transform and lies on the board as no thing', () => {
  const { deps, heard } = lent({});
  const picture = new Picture();
  const part: CarryPart = {
    box: { x: 10, y: 20, width: 100, height: 40 },
    picture: picture as unknown as HTMLElement,
  };
  const carry = carryPart(part, deps);
  assert.equal(picture.style.transform, 'translate(60px, 80px)', 'where it begins, in the world');
  carry.move(5, 7, NONE, true);
  assert.equal(picture.style.transform, 'translate(65px, 87px)');
  // Over a card the guides go: nothing there is snapped to.
  carry.move(6, 7, NONE, false);
  assert.deepEqual(
    heard.map((one) => one[0]),
    ['lift', 'show', 'clear'],
  );
  assert.deepEqual(carry.drop(5, 7, NONE), { x: 15, y: 27 }, 'from the lead frame');
  assert.deepEqual(heard.at(-1), ['drop', [], null], 'the board stores no place for it');
});

test("a thing's figure moves alone, selected or not, and lies where it was let go", () => {
  const { deps, heard } = lent({ A: { x: 100, y: 100, width: 50, height: 50 } });
  const carry = carryPart({ name: 'A' }, deps);
  carry.move(10, 0, NONE, true);
  assert.deepEqual(heard[1], ['draw', { A: { x: 110, y: 100 } }]);
  assert.deepEqual(carry.drop(10, 0, NONE), { x: 60, y: 40 });
  assert.deepEqual(heard.at(-1), ['drop', ['A'], { A: { x: 110, y: 100 } }]);
  const again = carryPart({ name: 'A' }, deps);
  again.end();
  assert.deepEqual(heard.at(-1), ['drop', ['A'], null], 'ended elsewhere, it goes back');
});

// The things a carry makes.

const P = 'sections/Hero:Stack';
const entry = (id: string): StructureEntry => ({
  id,
  file: 'src/tsx/sections/Hero.tsx',
  line: 4,
  column: 7,
  tag: 'div',
  parent: P,
  hash: 'a'.repeat(16),
  text: null,
  props: [],
  component: 'Text',
  movable: null,
  accepts: true,
  mixed: false,
  interactive: false,
  root: null,
});
const A = `${P}/Text.2`;
const B = `${P}/Text.3`;
const structure: Structure = {
  version: 2,
  folder: '/d/hero/v2',
  etags: {},
  elements: [entry(`${P}/Text`), entry(A), entry(B), entry(`${P}/Text.4`)],
  sections: [],
};
/** After the element before it: where A and B each stood, as if the other had gone already. */
const home = { anchor: `${P}/Text`, place: 'after' };
// The owner's nav (FX4): Customers, Plans and Reports are the rows of a `.map` whose `li` holds
// only the link; a plan's card holds its heading beside the list of its features.
const ROW = 'sections/Nav:nav/ul/li';
const LINK = `${ROW}/Link`;
const PLAN = `${P}/Card`;
const HEADING = `${PLAN}/Heading`;
const rows: Structure = {
  ...structure,
  elements: [
    // `row` as the structure map says it (`rowAt`): the row and its only child leave as an entry.
    { ...entry(ROW), parent: 'sections/Nav:nav/ul', lists: [ROW], item: true, row: true },
    { ...entry(LINK), parent: ROW, lists: [ROW], component: 'Link', row: true },
    { ...entry(PLAN), lists: [PLAN], item: true, row: true },
    { ...entry(HEADING), parent: PLAN, lists: [PLAN], component: 'Heading' },
    { ...entry(`${PLAN}/ul`), parent: PLAN, lists: [PLAN] },
  ],
};

test('elements carried out become a thing each, set down as they stood, each keeping its home', () => {
  const things = thingsOut({
    ids: [A, B],
    boxes: [
      { x: 10, y: 20, width: 100.4, height: 30 },
      { x: 30, y: 70, width: 3000, height: 30 },
    ],
    at: { x: 500, y: 300 },
    card: 390,
    copy: false,
    path: undefined,
    structure,
    taken: ['Text1'],
    placeAt: (at) => at,
  });
  assert.deepEqual(things, [
    // Up to the whole pixel, so the text keeps its lines.
    { name: 'Text2', x: 500, y: 300, box: 101, card: 390, home },
    { name: 'Text3', x: 520, y: 350, box: 2560, card: 390, home },
  ]);
});

test('several are set down from the top left of the box around them all, as the picture shows', () => {
  const things = thingsOut({
    ids: [A, B],
    boxes: [
      { x: 30, y: 20, width: 100, height: 30 },
      { x: 10, y: 50, width: 100, height: 30 },
    ],
    at: { x: 500, y: 300 },
    card: 390,
    copy: true,
    path: undefined,
    structure,
    taken: [],
    placeAt: (at) => at,
  });
  assert.deepEqual(
    things.map((thing) => [thing.x, thing.y]),
    [
      [520, 300],
      [500, 330],
    ],
  );
});

test('a copy has no home, and an element not found takes the palette box at the place', () => {
  const [thing] = thingsOut({
    ids: [A],
    boxes: [null],
    at: { x: 5, y: 6 },
    card: 390,
    copy: true,
    path: undefined,
    structure,
    taken: [],
    placeAt: (at) => at,
  });
  assert.deepEqual(thing, { name: 'Text1', x: 5, y: 6, box: 320, card: 390 });
});

// The page's side.

type Posted = Record<string, unknown>;

/** A card's or a thing's frame on the page at zoom 1, 400 px wide and 800 tall. */
function card(
  name: string,
  left: number,
  top = 0,
): { frame: Frame; posted: Posted[]; marks: Set<string> } {
  const posted: Posted[] = [];
  const marks = new Set<string>();
  const element = {
    width: '400',
    clientLeft: 0,
    clientTop: 0,
    getBoundingClientRect: () => ({
      left,
      top,
      right: left + 400,
      bottom: top + 800,
      width: 400,
      height: 800,
    }),
    contentWindow: { postMessage: (message: Posted) => posted.push(message) },
    toggleAttribute: (mark: string) => marks.add(mark),
    removeAttribute: (mark: string) => marks.delete(mark),
    blur: () => marks.add('blurred'),
  };
  const frame: Frame = {
    role: 'current',
    channel: name.repeat(20),
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  return { frame, posted, marks };
}

const kinds = (posted: Posted[]): unknown[] =>
  posted.map((one) => (one.type === 'drag' ? [one.phase, one.x, one.y] : [one.type, one.how]));

/** A message of `from`'s frame, as the page's window hears it. */
const said = (from: Frame, data: Posted): Event =>
  Object.assign(new Event('message'), {
    origin: 'null',
    source: from.element.contentWindow,
    data: { kitvas: 1, channel: from.channel, ...data },
  });

/**
 * The page: card a (the edit card and the lead) at 0, card b at 600, the frame of the thing Card1
 * below them, whose figure is 100 px wide at (450, 900), with its `home`. The board's requests
 * answer `outcome`.
 */
function page(state: Partial<EditorState> = {}, outcome = 'applied', home?: Home) {
  const a = card('a', 0);
  const b = card('b', 600);
  const t = card('t', 450, 880);
  const heard: Heard[] = [];
  const lays: [EditOp[], string][] = [];
  const spare = { shown: [] as [number, string[], number | undefined][], loads: 0, hides: 0 };
  let now = { on: true, zoom: 1, builds: 0, structure, ...state } as unknown as EditorState;
  const listeners = new Set<(next: EditorState, previous: EditorState) => void>();
  const store = {
    get: () => now,
    set(patch: Partial<EditorState>) {
      const previous = now;
      now = { ...now, ...patch };
      for (const listener of listeners) listener(now, previous);
    },
    subscribe(listener: (next: EditorState, previous: EditorState) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  const edit: Posted[] = [];
  const bridge = {
    frame: a.frame,
    frames: () => [a.frame, b.frame, t.frame],
    send: (body: Posted) => edit.push(body),
  };
  const ctx = { slug: 'hero', store, bridge } as unknown as EditorContext;
  const thing = {
    thing: { name: 'Card1', x: 450, y: 900, box: 100, card: 390, ...(home ? { home } : {}) },
    frame: t.frame,
    figure: {
      getBoundingClientRect: () => ({ left: 450, top: 900, right: 550, bottom: 950, width: 100 }),
    },
  };
  const releases: string[] = [];
  const view = {
    things: () => [thing],
    byFrame: (one: Frame) => (one === t.frame ? thing : undefined),
    lead: a.frame,
    placeAt: (at: Point) => at,
    frameOf: () => undefined,
    carry(part: CarryPart): BoardCarry {
      heard.push(['carry', 'name' in part ? part.name : part.box]);
      return {
        move: (dx, dy, _keys, board) => heard.push(['move', dx, dy, board]),
        drop(dx, dy) {
          heard.push(['drop', dx, dy]);
          return { x: 500, y: 300 };
        },
        end: () => heard.push(['end']),
      };
    },
    hold(name: string) {
      heard.push(['hold', name]);
      return () => releases.push(name);
    },
  } as unknown as BoardView;
  const fake: Spare = {
    picture: new Picture() as unknown as HTMLElement,
    load: () => {
      spare.loads += 1;
    },
    show: (width, ids, item) => {
      spare.shown.push([width, [...ids], item]);
      return Promise.resolve({ width: 120, height: 40 });
    },
    hide: () => {
      spare.hides += 1;
    },
  };
  const carry = mountCarry({
    ctx,
    view,
    canvas: { locate: () => Promise.resolve({ x: 10, y: 20, width: 120, height: 40 }) },
    spare: fake,
    editing: {
      lay(ops, label) {
        lays.push([ops, label]);
        return Promise.resolve({ outcome } as unknown as EditOutcome);
      },
    },
  });
  return { a, b, t, carry, heard, lays, spare, edit, releases, store };
}

const carryOf = (from: Frame, phase: CarryPhase, x: number, y: number): CarryMessage => ({
  kitvas: 1,
  channel: from.channel,
  type: 'carry',
  phase,
  source: { kind: 'move', ids: [A] },
  x,
  y,
  buttons: phase === 'end' ? 0 : 1,
  alt: false,
});

/** The frame's `out` of one copy of a list element (FX4): copy `item` of a one-level list. */
const copyOut = (from: Frame, id: string, item: number): CarryMessage => ({
  ...carryOf(from, 'out', 410, 100),
  source: { kind: 'move', ids: [id], item, path: [item] },
});

function pointer(type: string, x: number, y: number, buttons = 1, altKey = false): Event {
  return Object.assign(new Event(type, { cancelable: true }), {
    buttons,
    clientX: x,
    clientY: y,
    shiftKey: false,
    ctrlKey: false,
    metaKey: false,
    altKey,
  });
}

test('let go over the board, the element comes out as a thing in one request', async () => {
  const p = page();
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
  assert.deepEqual(p.spare.shown, [[400, [A], undefined]], 'the spare shows it at the card width');
  assert.ok(p.a.marks.has('data-carried'), 'its frame keeps the pointer');
  await settled();
  window.dispatchEvent(pointer('pointermove', 500, 300));
  nextFrame();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  assert.deepEqual(p.heard, [
    ['carry', { x: 410, y: 100, width: 120, height: 40 }],
    ['move', 0, 0, true],
    ['move', 90, 200, true],
    ['drop', 90, 200],
  ]);
  // A move: its frame hides the element at once, and nothing gives it back once written.
  assert.deepEqual(kinds(p.a.posted), [['carried', 'taken']]);
  assert.equal(p.a.marks.has('data-carried'), false);
  const thing = { op: 'addThing', name: 'Text1', x: 500, y: 300, box: 120, card: 400, home };
  const move = { op: 'moveElement', id: A, anchor: 'board/Text1:div', place: 'first' };
  assert.deepEqual(p.lays, [[[thing, move], 'board.out.label']]);
  assert.equal(p.spare.hides, 1, 'the picture goes once the thing is drawn');
  // The carry is over: the pointer moves nothing now.
  window.dispatchEvent(pointer('pointermove', 600, 300));
  nextFrame();
  assert.equal(p.heard.length, 4);
});

test("a table's row let go over the board writes nothing and shows again in its frame", async () => {
  const table: Structure = {
    ...structure,
    elements: structure.elements.map((one) => (one.id === A ? { ...one, tag: 'tr' } : one)),
  };
  const p = page({ structure: table });
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  assert.deepEqual(p.lays, []);
  assert.deepEqual(
    p.a.posted.map((one) => one.type),
    ['carried', 'drop-back'],
  );
});

test('a move on the board that is not written shows again in its frame: `drop-back`', async () => {
  const p = page({}, 'refused');
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
  await settled();
  window.dispatchEvent(pointer('pointerup', 500, 300, 0));
  await settled();
  assert.equal(p.lays.length, 1);
  assert.deepEqual(
    p.a.posted.map((one) => [one.type, one.how]),
    [
      ['carried', 'taken'],
      ['drop-back', undefined],
    ],
  );
  assert.equal(p.spare.hides, 1);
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
  assert.deepEqual(p.lays, [[[thing, move], 'board.out.label']], 'as wide as its picture');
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
  assert.deepEqual(p.lays, [[[thing, move], 'board.out.label']], 'its thing has no home');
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

test("a thing's element copied into a card leaves the thing: its figure goes back, unheld", () => {
  const p = page();
  p.carry.hear(p.t.frame, carryOf(p.t.frame, 'out', 120, 30));
  window.dispatchEvent(pointer('pointermove', 700, 100, 1, true));
  nextFrame();
  window.dispatchEvent(pointer('pointerup', 700, 100, 0, true));
  assert.deepEqual(p.b.posted[0]?.source, { kind: 'move', ids: [A], copy: true });
  assert.deepEqual(p.heard.at(-1), ['end']);
  assert.equal(
    p.heard.some((one) => one[0] === 'hold'),
    false,
  );
});

test('back over its own card the frame takes its drag again; Esc cancels: nothing written', () => {
  const p = page();
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'in', 390, 100));
  nextFrame();
  assert.deepEqual(kinds(p.a.posted), [['carried', 'back']]);
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
  const esc = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' });
  window.dispatchEvent(esc);
  assert.ok(esc.defaultPrevented);
  assert.deepEqual(kinds(p.a.posted), [
    ['carried', 'back'],
    ['carried', 'cancelled'],
  ]);
  assert.deepEqual(p.lays, []);
});

test('the end comes at the last point: the frame let go, or a move with no button', async () => {
  const p = page();
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'out', 410, 100));
  await settled();
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'move', 500, 300));
  nextFrame();
  window.dispatchEvent(pointer('pointermove', 900, 900, 0));
  // The frame's own end comes after: the carry is over already.
  p.carry.hear(p.a.frame, carryOf(p.a.frame, 'end', 900, 900));
  await settled();
  assert.deepEqual(p.heard.at(-1), ['drop', 90, 200]);
  assert.equal(p.lays.length, 1);
});

test("a thing's own element moves its thing: its frame lets go at once", () => {
  const p = page();
  p.carry.hear(p.t.frame, carryOf(p.t.frame, 'out', 120, 30));
  assert.deepEqual(kinds(p.t.posted), [['carried', 'dropped']]);
  assert.ok(p.t.marks.has('blurred'), 'the keys come back to the page');
  assert.deepEqual(p.spare.shown, []);
  // The frame said its last word: what comes from it now is no part of the carry.
  p.carry.hear(p.t.frame, carryOf(p.t.frame, 'end', 0, 0));
  nextFrame();
  window.dispatchEvent(pointer('pointermove', 600, 940));
  nextFrame();
  window.dispatchEvent(pointer('pointerup', 600, 940, 0));
  assert.deepEqual(p.heard, [
    ['carry', 'Card1'],
    ['move', 0, 0, true],
    ['move', 30, 30, true],
    ['drop', 30, 30],
  ]);
  assert.deepEqual(p.lays, [], 'the board writes its place (`onPlaced`)');
});

test('a thing whose home is a copy of a list tells a card that list: Put back by a drag', () => {
  const p = page({ structure: rows }, 'applied', { anchor: LINK, place: 'after', path: [2] });
  p.carry.hear(p.t.frame, carryOf(p.t.frame, 'out', 120, 30));
  window.dispatchEvent(pointer('pointermove', 700, 100));
  nextFrame();
  // With Alt it is a copy, which goes in as any element does.
  window.dispatchEvent(pointer('pointermove', 710, 120, 1, true));
  nextFrame();
  assert.deepEqual(
    p.b.posted.map((one) => one.source),
    [{ kind: 'move', ids: [A], list: ROW }, { kind: 'move', ids: [A], copy: true }, null],
  );
});

test("a thing's element let go in a card: its figure is held there until the card is ready", async () => {
  const p = page();
  p.carry.hear(p.t.frame, carryOf(p.t.frame, 'out', 120, 30));
  window.dispatchEvent(pointer('pointermove', 700, 100));
  nextFrame();
  window.dispatchEvent(pointer('pointerup', 700, 100, 0));
  assert.deepEqual(kinds(p.b.posted), [
    ['start', 100, 100],
    ['end', 100, 100],
  ]);
  assert.deepEqual(p.heard.slice(-2), [['hold', 'Card1'], ['end']]);
  await settled();
  assert.deepEqual(p.releases, []);
  window.dispatchEvent(said(p.b.frame, { type: 'ready', state: 'filled', choice: {} }));
  await settled();
  assert.deepEqual(p.releases, ['Card1']);
});

test('the spare loads when editing starts and after each build, not on any other change', () => {
  const p = page({ on: false });
  assert.equal(p.spare.loads, 0);
  p.store.set({ on: true });
  assert.equal(p.spare.loads, 1);
  p.store.set({ zoom: 2 });
  assert.equal(p.spare.loads, 1);
  p.store.set({ builds: 1 });
  assert.equal(p.spare.loads, 2);
});

test("a palette component's catalog preview stands in its thing until the thing's frame draws", async () => {
  const t = card('t', 0);
  const figure = new Picture();
  const view = {
    things: () => [{ thing: { name: 'Button1' }, frame: t.frame, figure }],
    frameOf: () => t.frame,
  } as unknown as BoardView;
  standIn(view, 'Button1', '/k/previews/Button.png');
  const [shown] = figure.children;
  assert.equal(shown?.src, '/k/previews/Button.png');
  assert.equal(shown?.className, 'board-stand');
  const reach = { top: 0, right: 0, bottom: 0, left: 0 };
  window.dispatchEvent(said(t.frame, { type: 'box', width: 0, height: 0, reach }));
  await settled();
  assert.equal(figure.children.length, 1, 'a box of no width draws nothing yet');
  window.dispatchEvent(said(t.frame, { type: 'box', width: 120, height: 40, reach }));
  await settled();
  assert.equal(figure.children.length, 0);
});
