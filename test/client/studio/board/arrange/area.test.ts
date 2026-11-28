import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boardArea } from '../../../../../client/studio/board/arrange/area.ts';

const content = { x: 0, y: 0, width: 1280, height: 832 };
const room = { width: 500, height: 400 };

test('a view inside the content changes nothing but the room around it', () => {
  const inside = { x: 100, y: 100, width: 500, height: 400 };
  assert.deepEqual(boardArea(content, inside, room), {
    x: -500,
    y: -400,
    width: 2280,
    height: 1632,
  });
});

test('a view past the content is held too, with a room past it', () => {
  const right = { x: 1000, y: 500, width: 800, height: 600 };
  assert.deepEqual(boardArea(content, right, room), {
    x: -500,
    y: -400,
    width: 2800,
    height: 1900,
  });
  const left = { x: -900, y: -50, width: 400, height: 300 };
  assert.deepEqual(boardArea(content, left, room), {
    x: -1400,
    y: -450,
    width: 3180,
    height: 1682,
  });
});
