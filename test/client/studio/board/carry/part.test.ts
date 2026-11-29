import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type BoardCarryDeps,
  type CarryPart,
  carryPart,
  type LabelRun,
  labelMove,
} from '../../../../../client/studio/board/carry/part.ts';
import type { Box, Point } from '../../../../../client/studio/canvas/zoom.ts';

const NONE = { free: false, axis: false };

type Heard = unknown[];

/** What a carry borrows of the board, over plain boxes, with the lead frame at (50, 60). */
function lent(
  boxes: Record<string, Box>,
  selected = ['Other'],
): { deps: BoardCarryDeps; heard: Heard[] } {
  const heard: Heard[] = [];
  const deps: BoardCarryDeps = {
    lift: () => heard.push(['lift']),
    draw: (places) => heard.push(['draw', Object.fromEntries(places)]),
    drop: (names, places) =>
      heard.push(['drop', [...names], places === null ? null : Object.fromEntries(places)]),
    zoom: () => 1,
    boxes: () => new Map(Object.entries(boxes)),
    selected: () => selected,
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
  const picture = { style: {} as Record<string, string> };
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

// A thing's label.

const ROW = {
  A: { x: 0, y: 0, width: 50, height: 50 },
  B: { x: 200, y: 0, width: 50, height: 50 },
};

/** A label, and its press at (10, 20) as the page hears it. */
function labelAt(): { label: HTMLElement; press: () => void } {
  const target = new EventTarget();
  const press = (): void => {
    target.dispatchEvent(Object.assign(new Event('pointerdown'), { clientX: 10, clientY: 20 }));
  };
  return { label: target as unknown as HTMLElement, press };
}

/** The page's carry: what it was asked and told; it takes every one asked for, or none. */
function pageCarry(heard: Heard[], takes = true): (from: Point) => LabelRun | null {
  return (from) => {
    heard.push(['carry', from]);
    return takes
      ? { end: () => heard.push(['run end']), cancel: () => heard.push(['run cancel']) }
      : null;
  };
}

test("a label of a thing that moves alone is the page's carry from its press, ended by it", () => {
  const { deps, heard } = lent(ROW, ['A']);
  const { label, press } = labelAt();
  const move = labelMove('A', label, deps, pageCarry(heard));
  press();
  move.begin();
  // The page hears the pointer itself: the board moves nothing.
  move.step(5, 5, NONE);
  move.end(5, 5, NONE);
  // Esc, or a cancelled pointer, cancels it.
  move.begin();
  move.cancel();
  assert.deepEqual(heard, [
    ['carry', { x: 10, y: 20 }],
    ['run end'],
    ['carry', { x: 10, y: 20 }],
    ['run cancel'],
  ]);
});

test('several selected things dragged by one label move on the board: none goes into a page', () => {
  const { deps, heard } = lent(ROW, ['A', 'B']);
  const { label, press } = labelAt();
  const move = labelMove('A', label, deps, pageCarry(heard));
  press();
  move.begin();
  move.step(10, 0, NONE);
  move.end(10, 0, NONE);
  const places = { A: { x: 10, y: 0 }, B: { x: 210, y: 0 } };
  assert.deepEqual(heard, [
    ['lift'],
    ['draw', places],
    ['show'],
    ['clear'],
    ['drop', ['A', 'B'], places],
  ]);
});

test('a label the page takes no carry of moves its thing on the board, and Esc puts it back', () => {
  const { deps, heard } = lent({ A: ROW.A });
  const { label, press } = labelAt();
  const move = labelMove('A', label, deps, pageCarry(heard, false));
  press();
  move.begin();
  move.step(0, 10, NONE);
  move.cancel();
  assert.deepEqual(heard, [
    ['carry', { x: 10, y: 20 }],
    ['lift'],
    ['draw', { A: { x: 0, y: 10 } }],
    ['show'],
    ['clear'],
    ['drop', ['A'], null],
  ]);
});
