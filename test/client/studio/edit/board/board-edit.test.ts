import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import type { BoardView, ThingView } from '../../../../../client/studio/board/board.ts';
import type { Point } from '../../../../../client/studio/canvas/zoom.ts';
import { provideBoard } from '../../../../../client/studio/edit/board/board-access.ts';
import { boardEditing, spacingTokens } from '../../../../../client/studio/edit/board/board-edit.ts';
import { rootOf } from '../../../../../client/studio/edit/board/board-ops.ts';
import type { EditorContext } from '../../../../../client/studio/edit/context.ts';
import { createStore, type Gesture, type Store } from '../../../../../client/studio/edit/store.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';
import type { TokenOption } from '../../../../../src/edit/index.ts';
import type { Thing } from '../../../../../src/shared/values/board.ts';
import type { Structure } from '../../../../../src/studio/api/edit/structure-schemas.ts';
import { until } from '../../../../helpers/wait.ts';

const thing = (name: string, x: number, y: number): Thing => ({ name, x, y, box: 100, card: 390 });

/** A board's view over plain things: a box is the thing's place, its box wide and 50 high. */
function fakeBoard(start: Thing[]): {
  view: BoardView;
  placed: ((places: ReadonlyMap<string, Point>) => void)[];
} {
  let things = [...start];
  const placed: ((places: ReadonlyMap<string, Point>) => void)[] = [];
  const viewOf = (one: Thing): ThingView => ({ thing: one }) as unknown as ThingView;
  const view: BoardView = {
    things: () => things.map(viewOf),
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
};

function fixture(selection: string[], things: Thing[], structure?: Structure): Fixture {
  const store = createStore('demo');
  store.set({ on: true, selection, structure: structure ?? null });
  const gestures: Gesture[] = [];
  const ctx = {
    slug: 'demo',
    store,
    history: {
      apply: async (gesture: Gesture) => {
        gestures.push(gesture);
        return { outcome: 'applied' };
      },
    },
    bridge: { frames: () => [] },
  } as unknown as EditorContext;
  const board = fakeBoard(things);
  provideBoard(board.view);
  return { store, gestures, placed: board.placed, editing: boardEditing(ctx) };
}

const real = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = real;
  provideBoard(null);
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
