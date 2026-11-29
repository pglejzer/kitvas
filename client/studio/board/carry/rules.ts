// A drag carried past its card's edge (plan 31, part B, CB4): where it is and what each event
// asks for. The pointer goes where the browser sends it, so the page hears the frame's `carry`
// messages and its own pointer both; each becomes a `CarryEvent` in page pixels, and these rules
// keep one answer for both sides. Pure, no DOM.
//
// A carry starts when the source frame says its drag is out: the state `{ phase: 'carrying',
// source, from, over: { kind: 'source' }, at }` and a `frame-move` at that point. Over another
// card the drag is forwarded there (`start` on the way in, `cancel` on the way out); over the
// board it is the page's. Back over its own card the frame's drag is its own again: `back`, and
// the page's part ends (another `out` starts a new carry). It ends on the first of `page-up`,
// `frame-end` and `no-buttons`, at the last point heard before it, where the picture is drawn
// (the point of a move with no button is past the release); Esc cancels. Whatever comes after
// the end does nothing.
//
// A `forward` is sent at the carry's point: the move's own point while it carries, the last
// point at its end. `drop-card` follows the forwarded `end`: that card's drop writes.

import type { DragPhase, DragSource } from '../../../channel/structure-protocol.ts';
import type { Point } from '../../canvas/zoom.ts';

export type CarryEvent = {
  kind: 'frame-move' | 'page-move' | 'frame-end' | 'page-up' | 'no-buttons' | 'escape';
  x: number;
  y: number;
};

export type Over = { kind: 'source' } | { kind: 'card'; channel: string } | { kind: 'board' };

export type CarryState =
  | { phase: 'idle' }
  | { phase: 'carrying'; source: DragSource; from: string; over: Over; at: Point };

export type Effect =
  | { kind: 'forward'; channel: string; phase: DragPhase }
  | { kind: 'drop-board'; at: Point }
  | { kind: 'drop-card'; channel: string }
  | { kind: 'cancel' }
  | { kind: 'back' };

const IDLE: CarryState = { phase: 'idle' };

/** The drag message for the card the carry is over; none over the board or its own card. */
const forward = (over: Over, phase: DragPhase): Effect[] =>
  over.kind === 'card' ? [{ kind: 'forward', channel: over.channel, phase }] : [];

const same = (a: Over, b: Over): boolean =>
  a.kind === 'card' && b.kind === 'card' ? a.channel === b.channel : a.kind === b.kind;

export function carryStep(
  state: CarryState,
  event: CarryEvent,
  overOf: (point: Point) => Over,
): { state: CarryState; effects: Effect[] } {
  if (state.phase === 'idle') return { state, effects: [] };
  const { over, at } = state;
  if (event.kind === 'frame-move' || event.kind === 'page-move') {
    const point = { x: event.x, y: event.y };
    const next = overOf(point);
    if (next.kind === 'source') {
      return { state: IDLE, effects: [...forward(over, 'cancel'), { kind: 'back' }] };
    }
    if (same(over, next)) {
      return { state: { ...state, at: point }, effects: forward(next, 'move') };
    }
    const effects = [...forward(over, 'cancel'), ...forward(next, 'start')];
    return { state: { ...state, over: next, at: point }, effects };
  }
  if (event.kind === 'escape') {
    return { state: IDLE, effects: [...forward(over, 'cancel'), { kind: 'cancel' }] };
  }
  if (over.kind === 'card') {
    return {
      state: IDLE,
      effects: [...forward(over, 'end'), { kind: 'drop-card', channel: over.channel }],
    };
  }
  if (over.kind === 'board') return { state: IDLE, effects: [{ kind: 'drop-board', at }] };
  // Ended over its own card before a move told where it went: there is nothing to drop on.
  return { state: IDLE, effects: [{ kind: 'cancel' }] };
}
