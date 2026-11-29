import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type CarryEvent,
  type CarryState,
  carryStep,
  type Effect,
  type Over,
} from '../../../../../client/studio/board/carry/rules.ts';
import type { Point } from '../../../../../client/studio/canvas/zoom.ts';

// The source card stands at x 0 to 99, card `b` at 100 to 199, card `c` at 200 to 299; anything
// right of them is the empty board.
const overOf = ({ x }: Point): Over => {
  if (x < 100) return { kind: 'source' };
  if (x < 200) return { kind: 'card', channel: 'b' };
  if (x < 300) return { kind: 'card', channel: 'c' };
  return { kind: 'board' };
};

/** What the page knows once the source frame said `out` at `point`. */
const out = (point: Point): CarryState => ({
  phase: 'carrying',
  source: { kind: 'move', ids: ['sections/Plans:section/div/Card'] },
  from: 'a',
  over: { kind: 'source' },
  at: point,
});

/** The events in order, from a carry that went out at the first event's point. */
function run(events: CarryEvent[]): { state: CarryState; effects: Effect[][] } {
  const [first] = events;
  let state = out({ x: first?.x ?? 0, y: first?.y ?? 0 });
  const effects: Effect[][] = [];
  for (const event of events) {
    const step = carryStep(state, event, overOf);
    state = step.state;
    effects.push(step.effects);
  }
  return { state, effects };
}

const at = (kind: CarryEvent['kind'], x: number, y = 10): CarryEvent => ({ kind, x, y });

test('out over the board, a release on the page drops on the board there', () => {
  const { state, effects } = run([
    at('frame-move', 320),
    at('page-move', 340, 20),
    at('page-up', 340, 20),
  ]);
  assert.deepEqual(effects, [[], [], [{ kind: 'drop-board', at: { x: 340, y: 20 } }]]);
  assert.deepEqual(state, { phase: 'idle' });
});

test('out and back over its own card gives the drag back to the frame', () => {
  const { state, effects } = run([at('frame-move', 320), at('frame-move', 50)]);
  assert.deepEqual(effects, [[], [{ kind: 'back' }]]);
  assert.equal(state.phase, 'idle');
});

test('over another card the drag goes on there, and leaves the card before', () => {
  const { effects } = run([
    at('frame-move', 150),
    at('page-move', 160),
    at('page-move', 250),
    at('page-move', 350),
    at('page-move', 50),
  ]);
  assert.deepEqual(effects, [
    [{ kind: 'forward', channel: 'b', phase: 'start' }],
    [{ kind: 'forward', channel: 'b', phase: 'move' }],
    [
      { kind: 'forward', channel: 'b', phase: 'cancel' },
      { kind: 'forward', channel: 'c', phase: 'start' },
    ],
    [{ kind: 'forward', channel: 'c', phase: 'cancel' }],
    [{ kind: 'back' }],
  ]);
});

test('back over its own card from another card cancels the drag there first', () => {
  const { effects } = run([at('frame-move', 150), at('frame-move', 40)]);
  assert.deepEqual(effects[1], [
    { kind: 'forward', channel: 'b', phase: 'cancel' },
    { kind: 'back' },
  ]);
});

test('the end over a card ends the drag there and leaves the drop to that card', () => {
  const { effects } = run([at('frame-move', 150), at('frame-end', 150)]);
  assert.deepEqual(effects[1], [
    { kind: 'forward', channel: 'b', phase: 'end' },
    { kind: 'drop-card', channel: 'b' },
  ]);
});

test('a release both sides hear ends the carry once', () => {
  const pairs = [
    ['page-up', 'frame-end'],
    ['frame-end', 'page-up'],
    ['no-buttons', 'frame-end'],
  ] as const;
  for (const [first, second] of pairs) {
    const { state, effects } = run([at('frame-move', 320), at(first, 320), at(second, 320)]);
    assert.deepEqual(effects.slice(1), [[{ kind: 'drop-board', at: { x: 320, y: 10 } }], []]);
    assert.equal(state.phase, 'idle');
  }
});

test('a move with no button down ends where the carry last was', () => {
  // The release was nobody's to hear (a window switch); the pointer moved on without a button.
  const { effects } = run([
    at('frame-move', 320),
    at('page-move', 360, 40),
    at('no-buttons', 900, 500),
  ]);
  assert.deepEqual(effects[2], [{ kind: 'drop-board', at: { x: 360, y: 40 } }]);
});

test('Esc cancels, over the board and over a card, and nothing after it counts', () => {
  const board = run([at('frame-move', 320), at('escape', 0), at('page-up', 320)]);
  assert.deepEqual(board.effects.slice(1), [[{ kind: 'cancel' }], []]);
  const card = run([at('frame-move', 150), at('escape', 0)]);
  assert.deepEqual(card.effects[1], [
    { kind: 'forward', channel: 'b', phase: 'cancel' },
    { kind: 'cancel' },
  ]);
});

test('an end before any move from its own card drops nothing', () => {
  const { effects } = carryStep(out({ x: 50, y: 10 }), at('frame-end', 50), overOf);
  assert.deepEqual(effects, [{ kind: 'cancel' }]);
});

test('with no carry every event does nothing', () => {
  const idle: CarryState = { phase: 'idle' };
  const kinds = [
    'frame-move',
    'page-move',
    'frame-end',
    'page-up',
    'no-buttons',
    'escape',
  ] as const;
  for (const kind of kinds) {
    assert.deepEqual(carryStep(idle, at(kind, 320), overOf), { state: idle, effects: [] });
  }
});
