import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type Align,
  aligned,
  distributed,
  nearestToken,
  tidied,
} from '../../../../../client/studio/board/arrange/align.ts';

const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height });
const token = (name: string, px: number) => ({ name, px });
const places = (map: ReadonlyMap<string, { x: number; y: number }>) => Object.fromEntries(map);

// The box around these is x 0 to 70 and y 0 to 120.
const three = new Map([
  ['a', box(10, 20, 30, 40)],
  ['b', box(50, 0, 20, 10)],
  ['c', box(0, 100, 60, 20)],
]);

test('every Align moves the boxes to the edge or the middle of the box around them', () => {
  const expected: Record<Align, Record<string, { x: number; y: number }>> = {
    left: { a: { x: 0, y: 20 }, b: { x: 0, y: 0 }, c: { x: 0, y: 100 } },
    centre: { a: { x: 20, y: 20 }, b: { x: 25, y: 0 }, c: { x: 5, y: 100 } },
    right: { a: { x: 40, y: 20 }, b: { x: 50, y: 0 }, c: { x: 10, y: 100 } },
    top: { a: { x: 10, y: 0 }, b: { x: 50, y: 0 }, c: { x: 0, y: 0 } },
    middle: { a: { x: 10, y: 40 }, b: { x: 50, y: 55 }, c: { x: 0, y: 50 } },
    bottom: { a: { x: 10, y: 80 }, b: { x: 50, y: 110 }, c: { x: 0, y: 100 } },
  };
  for (const [how, want] of Object.entries(expected))
    assert.deepEqual(places(aligned(three, how as Align)), want, how);
});

test('aligning gives whole pixels and nothing for no boxes', () => {
  const odd = new Map([
    ['a', box(0, 0, 11, 10)],
    ['b', box(0, 0, 20, 10)],
  ]);
  assert.deepEqual(places(aligned(odd, 'centre')), { a: { x: 5, y: 0 }, b: { x: 0, y: 0 } });
  assert.equal(aligned(new Map(), 'left').size, 0);
});

test('distributing keeps the first and the last and makes the gaps between equal', () => {
  const row = new Map([
    ['c', box(200, 5, 50, 50)],
    ['a', box(0, 0, 50, 50)],
    ['b', box(70, 9, 50, 50)],
  ]);
  assert.deepEqual(places(distributed(row, 'x')), {
    a: { x: 0, y: 0 },
    b: { x: 100, y: 9 },
    c: { x: 200, y: 5 },
  });
  const column = new Map([
    ['a', box(3, 0, 50, 10)],
    ['b', box(0, 10, 50, 10)],
    ['c', box(7, 100, 50, 10)],
  ]);
  assert.deepEqual(places(distributed(column, 'y')), {
    a: { x: 3, y: 0 },
    b: { x: 0, y: 50 },
    c: { x: 7, y: 100 },
  });
});

test('distributing four boxes rounds each place, not the gap, and the last stays', () => {
  const four = new Map([
    ['a', box(0, 0, 10, 10)],
    ['b', box(5, 0, 10, 10)],
    ['c', box(20, 0, 10, 10)],
    ['d', box(100, 0, 10, 10)],
  ]);
  const xs = Object.values(places(distributed(four, 'x'))).map((place) => place.x);
  assert.deepEqual(xs, [0, 33, 67, 100]);
});

test('the nearest token to a distance, none with no tokens', () => {
  const tokens = [token('space-24', 24), token('space-32', 32)];
  assert.deepEqual(nearestToken(30, tokens), token('space-32', 32));
  assert.deepEqual(nearestToken(25, tokens), token('space-24', 24));
  assert.deepEqual(nearestToken(0, tokens), token('space-24', 24));
  assert.equal(nearestToken(30, []), null);
});

test('tidy up lays a row across with the token nearest to the average gap', () => {
  const row = new Map([
    ['a', box(0, 0, 100, 50)],
    ['b', box(140, 0, 100, 50)],
    ['c', box(290, 10, 100, 50)],
  ]);
  const tokens = [token('space-24', 24), token('space-48', 48)];
  assert.deepEqual(places(tidied(row, tokens)), {
    a: { x: 0, y: 0 },
    b: { x: 148, y: 0 },
    c: { x: 296, y: 10 },
  });
  // No token: the average (45) in whole pixels.
  assert.deepEqual(places(tidied(row, [])), {
    a: { x: 0, y: 0 },
    b: { x: 145, y: 0 },
    c: { x: 290, y: 10 },
  });
});

test('tidy up lays a column down and leaves each box across where it was', () => {
  const column = new Map([
    ['a', box(0, 0, 100, 50)],
    ['b', box(10, 80, 100, 50)],
    ['c', box(5, 170, 100, 50)],
  ]);
  const tokens = [token('space-24', 24), token('space-32', 32), token('space-40', 40)];
  assert.deepEqual(places(tidied(column, tokens)), {
    a: { x: 0, y: 0 },
    b: { x: 10, y: 82 },
    c: { x: 5, y: 164 },
  });
});

test('tidy up lays anything else out as a grid of its rows', () => {
  const grid = new Map([
    ['d', box(130, 80, 100, 50)],
    ['a', box(0, 0, 100, 50)],
    ['c', box(0, 80, 100, 50)],
    ['b', box(120, 0, 100, 50)],
  ]);
  const tokens = [token('space-16', 16), token('space-24', 24), token('space-32', 32)];
  assert.deepEqual(places(tidied(grid, tokens)), {
    a: { x: 0, y: 0 },
    b: { x: 124, y: 0 },
    c: { x: 0, y: 82 },
    d: { x: 124, y: 82 },
  });
  assert.equal(tidied(new Map(), tokens).size, 0);
});
