import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { BoardView } from '../../../../../client/studio/board/board.ts';
import type { Box, Point } from '../../../../../client/studio/canvas/zoom.ts';
import { createNudge, nudgeOf } from '../../../../../client/studio/edit/board/nudge.ts';

test('an arrow nudges 1 px, with Shift 10 px; any other key is none', () => {
  assert.deepEqual(nudgeOf('ArrowLeft', false), { x: -1, y: 0 });
  assert.deepEqual(nudgeOf('ArrowRight', false), { x: 1, y: 0 });
  assert.deepEqual(nudgeOf('ArrowUp', true), { x: 0, y: -10 });
  assert.deepEqual(nudgeOf('ArrowDown', true), { x: 0, y: 10 });
  assert.equal(nudgeOf('KeyA', false), null);
});

/** A view whose figures sit at `boxes`; `placeDrawn` moves them and answers the same points. */
function fakeView(boxes: Map<string, Box>): { view: BoardView; drawn: Point[][] } {
  const drawn: Point[][] = [];
  const view = {
    boxes: () => boxes,
    placeDrawn(places: ReadonlyMap<string, Point>): Map<string, Point> {
      drawn.push([...places.values()]);
      for (const [name, at] of places) {
        const box = boxes.get(name);
        if (box !== undefined) boxes.set(name, { ...box, ...at });
      }
      return new Map(places);
    },
  } as unknown as BoardView;
  return { view, drawn };
}

test('three presses move the figures each time and commit once, after the last', async () => {
  const boxes = new Map<string, Box>([
    ['A', { x: 10, y: 10, width: 50, height: 50 }],
    ['B', { x: 100, y: 10, width: 50, height: 50 }],
  ]);
  const { view, drawn } = fakeView(boxes);
  const committed: ReadonlyMap<string, Point>[] = [];
  const nudge = createNudge({ view: () => view, commit: (p) => committed.push(p), wait: 20 });
  nudge.press(['A', 'B'], 1, 0);
  nudge.press(['A', 'B'], 1, 0);
  nudge.press(['A', 'B'], 1, 0);
  assert.equal(drawn.length, 3);
  assert.equal(committed.length, 0);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.equal(committed.length, 1);
  assert.deepEqual(committed[0]?.get('A'), { x: 13, y: 10 });
  assert.deepEqual(committed[0]?.get('B'), { x: 103, y: 10 });
});

test('flush commits at once and a second flush has nothing to write', () => {
  const boxes = new Map<string, Box>([['A', { x: 0, y: 0, width: 5, height: 5 }]]);
  const { view } = fakeView(boxes);
  const committed: ReadonlyMap<string, Point>[] = [];
  const nudge = createNudge({ view: () => view, commit: (p) => committed.push(p) });
  nudge.press(['A'], 0, 10);
  nudge.flush();
  nudge.flush();
  assert.equal(committed.length, 1);
  assert.deepEqual(committed[0]?.get('A'), { x: 0, y: 10 });
});

test('a press with no board view or no known thing does nothing', () => {
  const none = createNudge({ view: () => null, commit: () => assert.fail('commit') });
  none.press(['A'], 1, 0);
  none.flush();
  const { view } = fakeView(new Map());
  const unknown = createNudge({ view: () => view, commit: () => assert.fail('commit') });
  unknown.press(['Nope'], 1, 0);
  unknown.flush();
});
