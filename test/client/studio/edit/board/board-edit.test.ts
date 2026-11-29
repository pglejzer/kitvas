import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { BoardView, ThingView } from '../../../../../client/studio/board/board.ts';
import type { ThingActState } from '../../../../../client/studio/board/thing-view.ts';
import type { Point } from '../../../../../client/studio/canvas/zoom.ts';
import { type AiControl, setAiControl } from '../../../../../client/studio/edit/ai/control.ts';
import { provideBoard } from '../../../../../client/studio/edit/board/board-access.ts';
import { boardEditing, spacingTokens } from '../../../../../client/studio/edit/board/board-edit.ts';
import { rootOf } from '../../../../../client/studio/edit/board/board-ops.ts';
import type { EditorContext } from '../../../../../client/studio/edit/context.ts';
import {
  createStore,
  type Gesture,
  type Store,
  withEtags,
} from '../../../../../client/studio/edit/store.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';
import type { EditOp, TokenOption } from '../../../../../src/edit/index.ts';
import { BOARD_FILE, type Thing } from '../../../../../src/shared/values/board.ts';
import type { Structure } from '../../../../../src/studio/api/edit/structure-schemas.ts';
import { until } from '../../../../helpers/wait.ts';

const thing = (name: string, x: number, y: number): Thing => ({ name, x, y, box: 100, card: 390 });

/** A figure whose label holds nothing to draw on. */
const figureOf = (): HTMLElement => ({ querySelector: () => null }) as unknown as HTMLElement;

/** A board's view over plain things: a box is the thing's place, its box wide and 50 high. */
function fakeBoard(start: Thing[]): {
  view: BoardView;
  placed: ((places: ReadonlyMap<string, Point>) => void)[];
} {
  let things = [...start];
  const placed: ((places: ReadonlyMap<string, Point>) => void)[] = [];
  const viewOf = (one: Thing): ThingView =>
    ({ thing: one, figure: figureOf() }) as unknown as ThingView;
  const view: BoardView = {
    things: () => things.map(viewOf),
    update(one) {
      things = things.map((was) => (was.name === one.name ? one : was));
    },
    add(one) {
      things = [...things, one];
      return viewOf(one);
    },
    remove(name) {
      things = things.filter((one) => one.name !== name);
    },
    place(name, x, y) {
      things = things.map((one) => (one.name === name ? { ...one, x, y } : one));
    },
    byFrame: () => undefined,
    frameOf: () => undefined,
    carry: () => {
      throw new Error('no carry in these tests');
    },
    carryLabels: () => {},
    hold: () => () => {},
    lead: {} as Frame,
    placeAt: (at) => at,
    boxes: () =>
      new Map(
        things.map(
          (one) => [one.name, { x: one.x, y: one.y, width: one.box, height: 50 }] as const,
        ),
      ),
    placeDrawn(places) {
      const changed = new Map<string, Point>();
      for (const [name, at] of places) {
        const was = things.find((one) => one.name === name);
        if (was && (was.x !== at.x || was.y !== at.y)) changed.set(name, at);
      }
      things = things.map((one) => ({ ...one, ...changed.get(one.name) }));
      return changed;
    },
    onPlaced(listener) {
      placed.push(listener);
    },
  };
  return { view, placed };
}

type Fixture = {
  store: Store;
  gestures: Gesture[];
  placed: ((places: ReadonlyMap<string, Point>) => void)[];
  editing: ReturnType<typeof boardEditing>;
  view: BoardView;
};

let written = 0;
/** What the history does with an applied answer that wrote the board: the store holds its things. */
function wrote(store: Store, things: Thing[]): void {
  written += 1;
  const etag = `"w${written}"`;
  store.set({ etags: { ...store.get().etags, [BOARD_FILE]: etag }, board: { etag, things } });
}

/** `after`: the board each write answers with; left out, a write answers no board. */
function fixture(
  selection: string[],
  things: Thing[],
  structure?: Structure,
  after?: Thing[],
): Fixture {
  const store = createStore('demo');
  store.set({ on: true, selection, structure: structure ?? null });
  const gestures: Gesture[] = [];
  const ctx = {
    slug: 'demo',
    store,
    history: {
      apply: async (gesture: Gesture) => {
        gestures.push(gesture);
        if (after !== undefined) wrote(store, after);
        return { outcome: 'applied' };
      },
    },
    bridge: { frames: () => [] },
  } as unknown as EditorContext;
  const board = fakeBoard(things);
  provideBoard(board.view);
  return { store, gestures, placed: board.placed, editing: boardEditing(ctx), view: board.view };
}

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
  provideBoard(null);
  setAiControl(null);
});

const HASH = '0'.repeat(16);
const THREE = [thing('Card1', 0, 0), thing('Card2', 200, 40), thing('Card3', 400, 80)];
const ROOTS = THREE.map((one) => rootOf(one.name));

test('a gesture that placed several things writes their places in one request', () => {
  const f = fixture([], THREE);
  // Any change of the store joins the editing to the board's view.
  f.store.set({ hovered: null });
  assert.equal(f.placed.length, 1);
  f.placed[0]?.(
    new Map([
      ['Card1', { x: 5, y: 6 }],
      ['Card2', { x: 7, y: 8 }],
    ]),
  );
  assert.deepEqual(f.gestures, [
    {
      ops: [
        { op: 'placeThing', name: 'Card1', x: 5, y: 6 },
        { op: 'placeThing', name: 'Card2', x: 7, y: 8 },
      ],
      label: 'layers.move',
    },
  ]);
});

test('Ctrl+D of three things is one request: each copy with its element, each with its own name', async () => {
  const elements = THREE.map((one) => ({
    id: `${rootOf(one.name)}/Button`,
    parent: rootOf(one.name),
    hash: HASH,
  }));
  const structure = { version: 2, folder: '/d', etags: {}, elements, sections: [] };
  const f = fixture(ROOTS, THREE, structure as unknown as Structure);
  globalThis.fetch = (async (input: unknown) => {
    const id = new URL(String(input), 'http://studio.test').searchParams.get('id') ?? '';
    return Response.json({ id, file: 'src/tsx/board/X.tsx', hash: HASH, source: '<B />' });
  }) as typeof fetch;
  assert.equal(f.editing.key('duplicate'), true);
  const [gesture] = await until(() => f.gestures.length > 0 && f.gestures);
  assert.equal(f.gestures.length, 1);
  assert.equal(gesture?.label, 'actions.label.duplicate');
  assert.equal(gesture?.selectCreated, true);
  const ops = gesture?.ops ?? [];
  assert.deepEqual(
    ops.map((op) => op.op),
    ['addThing', 'insertElement', 'addThing', 'insertElement', 'addThing', 'insertElement'],
  );
  assert.deepEqual(
    ops.flatMap((op) => (op.op === 'addThing' ? [op.name] : [])),
    ['Card4', 'Card5', 'Card6'],
  );
});

test('Delete of three things is one request', () => {
  const f = fixture(ROOTS, THREE);
  assert.equal(f.editing.key('delete'), true);
  assert.equal(f.gestures.length, 1);
  assert.deepEqual(
    f.gestures[0]?.ops.map((op) => op.op),
    ['removeThing', 'removeThing', 'removeThing'],
  );
});

test('align left on three things is one request of the places that changed', () => {
  const f = fixture(ROOTS, THREE);
  assert.equal(f.editing.arrange('left'), true);
  assert.deepEqual(f.gestures, [
    {
      ops: [
        { op: 'placeThing', name: 'Card2', x: 0, y: 40 },
        { op: 'placeThing', name: 'Card3', x: 0, y: 80 },
      ],
      label: 'board.arrange.label',
    },
  ]);
});

test('align centres moves all three in one request', () => {
  const apart = [thing('Card1', 0, 0), thing('Card2', 150, 60), thing('Card3', 400, 120)];
  const f = fixture(ROOTS, apart);
  assert.equal(f.editing.arrange('centre'), true);
  assert.equal(f.gestures.length, 1);
  assert.deepEqual(f.gestures[0]?.ops, [
    { op: 'placeThing', name: 'Card1', x: 200, y: 0 },
    { op: 'placeThing', name: 'Card2', x: 200, y: 60 },
    { op: 'placeThing', name: 'Card3', x: 200, y: 120 },
  ]);
});

test('arranging needs two or more things and nothing else selected', () => {
  assert.equal(fixture([ROOTS[0] ?? ''], THREE).editing.arrange('left'), false);
  const mixed = fixture([...ROOTS, 'sections/Hero:section'], THREE);
  assert.equal(mixed.editing.arrange('top'), false);
  assert.equal(mixed.editing.nudge(1, 0), false);
  assert.deepEqual(mixed.gestures, []);
});

test('a run of nudges is one request after the last press; a commit writes a run first', async () => {
  const f = fixture([ROOTS[0] ?? ''], THREE);
  for (let press = 0; press < 3; press += 1) assert.equal(f.editing.nudge(1, 0), true);
  await until(() => f.gestures.length > 0);
  assert.deepEqual(f.gestures, [
    { ops: [{ op: 'placeThing', name: 'Card1', x: 3, y: 0 }], label: 'layers.move' },
  ]);
  const g = fixture(ROOTS.slice(0, 2), THREE);
  g.editing.nudge(0, 10);
  g.editing.key('delete');
  assert.deepEqual(
    g.gestures.map((gesture) => gesture.ops.map((op) => op.op)),
    [
      ['placeThing', 'placeThing'],
      ['removeThing', 'removeThing'],
    ],
  );
});

test('the spacing tokens are the gap scale by size, named without --kit-', () => {
  const token = (name: string, css: string, type: TokenOption['type'] = 'dimension') => ({
    var: `--kit-${name.replace('.', '-')}`,
    path: name,
    type,
    css,
  });
  const tokens: TokenOption[] = [
    token('space.24', '24px'),
    token('space.8', '0.5rem'),
    token('radius.md', '6px'),
    token('color.ink', '#000000', 'color'),
  ];
  assert.deepEqual(spacingTokens(tokens), [
    { name: 'space-8', px: 8 },
    { name: 'space-24', px: 24 },
  ]);
});

const HERO = 'sections/Hero:section';
const home = { anchor: `${HERO}/h1`, place: 'after' } as const;

/** The page's h1 (the home's anchor, unless `withAnchor` is off) and the one element of Card1. */
function homeStructure(withAnchor: boolean): Structure {
  const elements = [
    ...(withAnchor ? [{ id: `${HERO}/h1`, parent: HERO, hash: HASH }] : []),
    { id: `${rootOf('Card1')}/Button`, parent: rootOf('Card1'), hash: HASH },
  ];
  return { version: 2, folder: '/d', etags: {}, elements, sections: [] } as unknown as Structure;
}

test('Put back is one request that moves the element home and takes the empty thing away', async () => {
  const f = fixture([], [{ ...thing('Card1', 0, 0), home }], homeStructure(true), []);
  assert.equal(await f.editing.putBack('Card1'), true);
  assert.equal(f.gestures.length, 1);
  assert.equal(f.gestures[0]?.label, 'board.putBack');
  assert.deepEqual(
    f.gestures[0]?.ops.map((op) => op.op),
    ['moveElement', 'removeThing'],
  );
  assert.deepEqual(f.view.things(), []);
});

test('the figures take the board as the server wrote it: the home it kept, with its gap', async () => {
  const kept = { anchor: `${HERO}/h1`, place: 'last', gap: { before: ' ' } } as const;
  const written: Thing[] = [{ ...thing('Card1', 0, 0), home: kept }];
  const f = fixture([], [thing('Card1', 0, 0)], undefined, written);
  await f.editing.lay([{ op: 'placeThing', name: 'Card1', x: 0, y: 0 }], 'move');
  assert.deepEqual(
    f.view.things().map((one) => one.thing),
    written,
  );
});

test('with its place gone Put back writes nothing and the thing says why', async () => {
  const f = fixture([], [{ ...thing('Card1', 0, 0), home }], homeStructure(false));
  assert.equal(await f.editing.putBack('Card1'), false);
  assert.deepEqual(f.gestures, []);
  f.store.set({ selection: [`${rootOf('Card1')}/Button`] });
  assert.deepEqual(f.editing.thingActs(f.store.get().selection), [
    { act: 'put-back', reason: 'board.putBack.gone' },
  ]);
  assert.equal(await f.editing.act('put-back'), false);
  assert.deepEqual(f.gestures, []);
});

test('the actions of a thing are for a selection inside that one thing, and run from the selection', async () => {
  const f = fixture(
    [],
    [{ ...thing('Card1', 0, 0), home }, thing('Card2', 200, 0)],
    homeStructure(true),
    [],
  );
  const inside = `${rootOf('Card1')}/Button`;
  // The root, an element inside it: on, with no reason.
  assert.deepEqual(f.editing.thingActs([rootOf('Card1')]), [{ act: 'put-back', reason: null }]);
  assert.deepEqual(f.editing.thingActs([inside]), [{ act: 'put-back', reason: null }]);
  // A thing with no home has none; two things, or a thing and the page, have none.
  assert.deepEqual(f.editing.thingActs([rootOf('Card2')]), []);
  assert.deepEqual(f.editing.thingActs([rootOf('Card1'), rootOf('Card2')]), []);
  assert.deepEqual(f.editing.thingActs([rootOf('Card1'), `${HERO}/h1`]), []);
  assert.deepEqual(f.editing.thingActs([]), []);
  f.store.set({ selection: [inside] });
  assert.equal(await f.editing.act('put-back'), true);
  assert.equal(f.gestures[0]?.label, 'board.putBack');
});

const aiWith = (over: Partial<AiControl>): AiControl => ({
  send: async () => true,
  improve: async () => false,
  variantsFor: () => [],
  show: () => {},
  apply: async () => false,
  refOf: () => null,
  layOut: async () => false,
  onChange: () => () => {},
  ...over,
});

const variantThing = (name: string, request: string, index: number): Thing => ({
  ...thing(name, 0, 0),
  variant: { request, index },
});
const VARIANTS = [
  variantThing('Variant1', 'r1', 0),
  variantThing('Variant2', 'r1', 1),
  variantThing('Variant3', 'r2', 0),
];

test('Use applies the variant and takes every thing of its request away, in one request', async () => {
  const f = fixture([], VARIANTS);
  const calls: { key: string; also: readonly EditOp[] | undefined }[] = [];
  setAiControl(
    aiWith({
      apply: async (key, also) => {
        calls.push({ key, also });
        wrote(
          f.store,
          VARIANTS.filter((one) => one.name === 'Variant3'),
        );
        return true;
      },
    }),
  );
  assert.equal(await f.editing.use('Variant2'), true);
  assert.deepEqual(calls, [
    {
      key: 'r1#1',
      also: [
        { op: 'removeThing', name: 'Variant1' },
        { op: 'removeThing', name: 'Variant2' },
      ],
    },
  ]);
  // The things of another request stay.
  assert.deepEqual(
    f.view.things().map((one) => one.thing.name),
    ['Variant3'],
  );
});

test('a Use that was not applied leaves the things', async () => {
  const f = fixture([], VARIANTS);
  setAiControl(aiWith({ apply: async () => false }));
  assert.equal(await f.editing.use('Variant1'), false);
  assert.equal(f.view.things().length, 3);
});

test('Discard is a removeThing of that one thing', async () => {
  const f = fixture([], VARIANTS);
  assert.equal(await f.editing.discard('Variant2'), true);
  assert.deepEqual(f.gestures, [
    { ops: [{ op: 'removeThing', name: 'Variant2' }], label: 'board.variant.discard' },
  ]);
});

test('a request that is out of date turns Use off with the reason; Discard and Compare stay on', () => {
  const f = fixture([], VARIANTS);
  const use = (): ThingActState | undefined =>
    f.editing.thingActs([rootOf('Variant1')]).find((one) => one.act === 'use');
  assert.deepEqual(
    f.editing.thingActs([rootOf('Variant1')]).map((one) => one.act),
    ['use', 'discard', 'compare'],
  );
  assert.deepEqual(
    f.editing.thingActs([rootOf('Variant1')]).filter((one) => one.act !== 'use'),
    [
      { act: 'discard', reason: null },
      { act: 'compare', reason: null },
    ],
  );
  // No card of the request in the tab: it is out of date or gone.
  assert.deepEqual(use(), { act: 'use', reason: 'board.variant.stale' });
  const ref = (ready: boolean, reason: string | null) => ({
    key: 'r1#0',
    request: 'r1',
    index: 0,
    label: 'Bolder',
    ready,
    reason,
  });
  setAiControl(aiWith({ refOf: () => ref(false, 'The element changed since Claude’s answer.') }));
  assert.deepEqual(use(), {
    act: 'use',
    reason: 'The element changed since Claude’s answer.',
  });
  setAiControl(aiWith({ refOf: () => ref(true, null) }));
  assert.deepEqual(use(), { act: 'use', reason: null });
});

test('an undo that takes the board file away takes the figures with it, and a redo brings them back', () => {
  const { store, view } = fixture([], THREE);
  store.set({ etags: { [BOARD_FILE]: '"b1"' } });
  // The undo's answer: the board file was removed, so it has no ETag any more.
  store.set({ etags: withEtags(store.get().etags, { [BOARD_FILE]: '' }) });
  assert.equal(store.get().etags[BOARD_FILE], undefined);
  assert.deepEqual(view.things(), []);
  // The redo's answer wrote the board again, and said its things.
  store.set({
    etags: withEtags(store.get().etags, { [BOARD_FILE]: '"b1"' }),
    board: { etag: '"b1"', things: THREE },
  });
  assert.deepEqual(
    view.things().map((one) => one.thing.name),
    THREE.map((one) => one.name),
  );
});
