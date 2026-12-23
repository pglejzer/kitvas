// What goes out of a page's pointer: held to the rate, ending on the last place.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPointers } from '../../../../client/studio/room/pointers.ts';
import type { Place } from '../../../../src/shared/values/share.ts';

const place = (x: number): Place => ({ on: 'board', x, y: 0 });

function setup() {
  const said: { at: Place | null; tap: boolean }[] = [];
  const pointers = createPointers(
    (at, tap) => said.push({ at, tap }),
    (ms, run) => {
      const timer = setTimeout(run, ms);
      return () => clearTimeout(timer);
    },
  );
  return { said, pointers };
}

test('200 moves in a second give at most 20 messages and end on the last place', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { said, pointers } = setup();
  for (let index = 0; index < 200; index += 1) {
    pointers.move(place(index));
    context.mock.timers.tick(5);
  }
  context.mock.timers.tick(50);
  assert.ok(said.length <= 20, String(said.length));
  assert.deepEqual(said.at(-1), { at: place(199), tap: false });
});

test("a frame's late null keeps the place on the board; the same place is said once", (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { said, pointers } = setup();
  pointers.move({ on: 'card', width: 1280, x: 1, y: 1 }, 'frame');
  context.mock.timers.tick(50);
  pointers.move(place(3));
  pointers.move(null, 'frame');
  context.mock.timers.tick(50);
  assert.deepEqual(said.at(-1), { at: place(3), tap: false });
  pointers.move(place(3));
  context.mock.timers.tick(50);
  assert.equal(said.length, 2);
  pointers.move(null);
  context.mock.timers.tick(50);
  assert.deepEqual(said.at(-1), { at: null, tap: false });
});

test("a place told by a frame outlives the page's own null, and that frame takes it back", (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { said, pointers } = setup();
  pointers.move(place(4), 'frame');
  pointers.move(null);
  context.mock.timers.tick(50);
  assert.deepEqual(said, [{ at: place(4), tap: false }]);
  pointers.move(null, 'frame');
  context.mock.timers.tick(50);
  assert.deepEqual(said.at(-1), { at: null, tap: false });
});

test('a tap goes at once and drops the move that waits', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const { said, pointers } = setup();
  pointers.move(place(1));
  pointers.tap(place(2));
  assert.deepEqual(said, [{ at: place(2), tap: true }]);
  context.mock.timers.tick(100);
  assert.equal(said.length, 1);
});
