import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Snap } from '../../../../client/studio/board/arrange/snap.ts';
import {
  type Around,
  guidedSnap,
  moveThings,
  type ThingMoveDeps,
} from '../../../../client/studio/board/guides.ts';
import type { Box } from '../../../../client/studio/canvas/zoom.ts';

const NONE = { free: false, axis: false };

/** A thing to the right whose left edge and top the moved box comes near. */
const AROUND: Around = {
  targets: [{ box: { x: 200, y: 0, width: 100, height: 50 }, kind: 'thing' }],
  tokens: [],
  zoom: 1,
};
const FROM: Box = { x: 0, y: 4, width: 100, height: 50 };

test('a move snaps on both axes; Ctrl or Cmd leaves it where the pointer put it', () => {
  const snapped = guidedSnap(AROUND, FROM, 97, 1, NONE);
  assert.deepEqual(snapped.box, { x: 100, y: 0, width: 100, height: 50 });
  assert.deepEqual(new Set(snapped.lines.map((line) => line.axis)), new Set(['x', 'y']));
  const free = guidedSnap(AROUND, FROM, 97.4, 1, { free: true, axis: false });
  assert.deepEqual(free.box, { x: 97, y: 5, width: 100, height: 50 });
  assert.deepEqual(free.lines, []);
  // The distances still show.
  assert.equal(free.gaps.length, 1);
});

test('Shift keeps the axis with the longer way: the other stays as at the press, unsnapped', () => {
  const held = guidedSnap(AROUND, FROM, 97, 1, { free: false, axis: true });
  assert.deepEqual(held.box, { x: 100, y: 4, width: 100, height: 50 });
  assert.ok(held.lines.length > 0);
  assert.ok(held.lines.every((line) => line.axis === 'x'));
  // Down the longer way: across stays.
  const down = guidedSnap(AROUND, FROM, 3, 30, { free: false, axis: true });
  assert.equal(down.box.x, 0);
  assert.equal(down.box.y, 34);
});

type Heard = unknown[];

/** `moveThings` over plain boxes, with what it told the board and the guides. */
function fixture(
  boxes: Record<string, Box>,
  selected: string[],
  sections: Box[] = [],
): { deps: ThingMoveDeps; heard: Heard[]; shown: Snap[]; cleared: () => number } {
  const heard: Heard[] = [];
  const shown: Snap[] = [];
  let cleared = 0;
  const deps: ThingMoveDeps = {
    lift: () => heard.push(['lift']),
    draw: (places) => heard.push(['draw', Object.fromEntries(places)]),
    drop: (names, places) =>
      heard.push(['drop', [...names], places === null ? null : Object.fromEntries(places)]),
    zoom: () => 1,
    boxes: () => new Map(Object.entries(boxes)),
    selected: () => selected,
    tokens: () => [],
    cards: () => [],
    sections: () => [Promise.resolve(sections)],
    guides: {
      show: (snap) => shown.push(snap),
      clear: () => {
        cleared += 1;
      },
    },
  };
  return { deps, heard, shown, cleared: () => cleared };
}

const ROW = {
  A: { x: 0, y: 0, width: 100, height: 50 },
  B: { x: 200, y: 0, width: 100, height: 50 },
  C: { x: 0, y: 300, width: 100, height: 50 },
};

test("a press on a selected thing's label moves every selected thing the same way, heard once", () => {
  const f = fixture(ROW, ['A', 'B']);
  const move = moveThings('A', f.deps);
  move.begin();
  move.step(10, 0, NONE);
  move.end(10, 0, NONE);
  const places = { A: { x: 10, y: 0 }, B: { x: 210, y: 0 } };
  assert.deepEqual(f.heard, [['lift'], ['draw', places], ['drop', ['A', 'B'], places]]);
  assert.equal(f.shown.length, 1);
  assert.equal(f.cleared(), 1);
});

test("a press on an unselected thing's label moves that thing alone", () => {
  const f = fixture(ROW, ['A', 'B']);
  const move = moveThings('C', f.deps);
  move.begin();
  move.end(0, 20, NONE);
  assert.deepEqual(f.heard, [['lift'], ['drop', ['C'], { C: { x: 0, y: 320 } }]]);
});

test('Esc puts every moved thing back: the board hears no place', () => {
  const f = fixture(ROW, ['A', 'B']);
  const move = moveThings('B', f.deps);
  move.begin();
  move.step(30, 30, NONE);
  move.cancel();
  move.end(30, 30, NONE);
  assert.deepEqual(f.heard.at(-1), ['drop', ['A', 'B'], null]);
  assert.equal(f.heard.filter((one) => one[0] === 'drop').length, 1);
  assert.equal(f.cleared(), 1);
});

test('the sections a card shows join the targets once it answers', async () => {
  const f = fixture({ A: ROW.A }, [], [{ x: 15, y: 200, width: 50, height: 50 }]);
  const move = moveThings('A', f.deps);
  move.begin();
  move.step(12, 0, NONE);
  await Promise.resolve();
  move.step(12, 0, NONE);
  assert.deepEqual(
    f.heard.filter((one) => one[0] === 'draw'),
    [
      ['draw', { A: { x: 12, y: 0 } }],
      ['draw', { A: { x: 15, y: 0 } }],
    ],
  );
});
