// A drag of the frame's own pointer past the frame's view (plan 31, CB2): from there the page owns
// it, so the frame tells the page where the pointer is, and the page tells the frame how it ended.
// The rest of the session's rules are in `test/client/frame/drag.test.ts`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type EditFrameMessage, parseEditFrame } from '../../../../client/channel/edit-protocol.ts';
import type { GestureLog } from '../../../../client/frame/drag/gesture/gesture-log.ts';
import { createSession, type Press, type Session } from '../../../../client/frame/drag/session.ts';
import type { Box, Point, Slot } from '../../../../client/frame/drag/slots/slots.ts';

const at = (x: number, y: number): Point => ({ x, y });
/** The frame's view: a card 400 px wide and 300 px high. */
const VIEW: Box = { left: 0, top: 0, width: 400, height: 300 };
const LINE: Slot = {
  anchor: 'A:main/Card.2',
  place: 'before',
  line: { x: 0, y: 40, length: 200, axis: 'x' },
  box: VIEW,
};
const MOVE: Press = { kind: 'move', ids: ['A:main/Card'], pick: null };
const SOURCE = { kind: 'move', ids: ['A:main/Card'] };
const head = { kitvas: 1, channel: 'c1' };

type Down = { buttons: number; alt: boolean };
/** The main button down, no Alt. */
const HELD: Down = { buttons: 1, alt: false };
/** The main button down, with Alt: a copy. */
const ALT: Down = { buttons: 1, alt: true };
/** Let go, no Alt. */
const UP: Down = { buttons: 0, alt: false };

/** A carry as the frame posts it. */
const carry = (phase: string, x: number, y: number, down = HELD): Record<string, unknown> => ({
  ...head,
  type: 'carry',
  phase,
  source: SOURCE,
  x,
  y,
  ...down,
});

type Bench = {
  session: Session;
  posted: EditFrameMessage[];
  /** What happened around the session, in order. */
  log: string[];
  shown: (Slot | null)[];
  /** What the gesture log heard of each end: `end <why> kept|lost`. */
  heard: string[];
  set: { slot: Slot | null; down: Down };
  /** Runs what waits for the next frame. */
  paint(): void;
};

function bench(): Bench {
  const posted: EditFrameMessage[] = [];
  const log: string[] = [];
  const shown: (Slot | null)[] = [];
  const heard: string[] = [];
  const waiting: (() => void)[] = [];
  const set: Bench['set'] = { slot: LINE, down: HELD };
  const gestures: GestureLog = {
    step: () => undefined,
    end: (why, kept) => {
      heard.push(`end ${why} ${kept ? 'kept' : 'lost'}`);
    },
    steps: () => [],
  };
  const session = createSession({
    channel: 'c1',
    post: (message) => {
      posted.push(message);
    },
    scale: () => 1,
    slot: () => set.slot,
    itemSlot: () => ({ slot: null, lists: [] }),
    indicate: (slot) => {
      shown.push(slot);
    },
    scroll: () => at(0, 0),
    outline: () => undefined,
    taken: () => ({ boxes: [], picks: () => [] }),
    family: () => ({ parent: null, row: [] }),
    started: () => {
      log.push('started');
    },
    ended: () => {
      log.push('ended');
    },
    preview: () => {
      log.push('preview');
    },
    previewItem: () => undefined,
    view: () => VIEW,
    down: () => set.down,
    frame: (step) => {
      waiting.push(step);
    },
    log: gestures,
  });
  const paint = (): void => {
    for (const step of waiting.splice(0)) step();
  };
  return { session, posted, log, shown, heard, set, paint };
}

/** A press in the card, a drag in it, then past its left edge. */
function out(b: Bench): void {
  b.session.press(MOVE, at(100, 100), false);
  b.session.move(at(100, 120));
  b.session.move(at(-20, 120));
}

test('a drag whose pointer leaves the view posts `carry out` once, with the source and the point', () => {
  const b = bench();
  b.session.press(MOVE, at(100, 100), false);
  b.session.move(at(100, 120));
  assert.equal(b.session.out(), false);
  // On the edge is still in the view.
  b.session.move(at(400, 120));
  assert.deepEqual(b.posted, []);
  b.session.move(at(-20, 120));
  assert.deepEqual(b.posted, [carry('out', -20, 120)]);
  // The page owns the drag now: the frame shows no slot, and the drag goes on.
  assert.deepEqual(b.shown, [LINE, LINE, null]);
  assert.equal(b.session.out(), true);
  assert.equal(b.session.active(), true);
  assert.deepEqual(b.log, ['started']);
  // Past any edge, also with the first move that passes the threshold.
  for (const point of [at(400.5, 10), at(10, -1), at(10, 301)]) {
    const other = bench();
    other.session.press(MOVE, at(100, 100), false);
    other.session.move(point);
    assert.deepEqual(other.posted, [carry('out', point.x, point.y)]);
  }
});

test('moves outside post `carry move` at most once a frame, where the pointer is last', () => {
  const b = bench();
  out(b);
  b.session.move(at(-30, 125));
  b.session.move(at(-40, 130));
  b.session.move(at(-50, 135));
  // Nothing until the frame paints, and then the last point only.
  assert.deepEqual(b.posted, [carry('out', -20, 120)]);
  b.paint();
  assert.deepEqual(b.posted, [carry('out', -20, 120), carry('move', -50, 135)]);
  b.paint();
  assert.equal(b.posted.length, 2);
  b.session.move(at(-60, 140));
  b.paint();
  assert.deepEqual(b.posted.at(-1), carry('move', -60, 140));
  // No slot is looked for while the pointer is out.
  assert.deepEqual(b.shown, [LINE, null]);
});

test('back inside, the frame posts `carry in` and shows its slots again', () => {
  const b = bench();
  out(b);
  b.session.move(at(-30, 125));
  b.session.move(at(50, 60));
  assert.deepEqual(b.posted, [carry('out', -20, 120), carry('in', 50, 60)]);
  assert.deepEqual(b.shown, [LINE, null, LINE]);
  assert.equal(b.session.out(), false);
  // The move that waited for the frame is not sent: the pointer is in.
  b.paint();
  assert.equal(b.posted.length, 2);
  // Let go in the card, it drops there as any drag does.
  b.session.release(at(50, 60));
  const drop = { ...head, type: 'drop', source: SOURCE, anchor: LINE.anchor, place: 'before' };
  assert.deepEqual(b.posted.at(-1), drop);
  assert.deepEqual(b.log, ['started', 'ended', 'preview']);
});

test('a lost capture, a blur or a move with no button while out end it at the last point', () => {
  for (const why of ['capture-lost', 'blur', 'no-buttons'] as const) {
    const b = bench();
    out(b);
    b.session.move(at(-40, 130));
    if (why === 'no-buttons') b.set.down = UP;
    b.session.cancel(why);
    // The frame only lost the pointer: the page drops the drag where it was, it is no cancel.
    assert.deepEqual(b.posted, [carry('out', -20, 120), carry('end', -40, 130, b.set.down)]);
    assert.equal(b.session.active(), false);
    assert.deepEqual(b.log, ['started', 'ended'], why);
    // Kept: no log of a lost gesture is posted.
    assert.deepEqual(b.heard, [`end ${why} kept`]);
    // The move that waited for the frame is not sent after the end.
    b.paint();
    assert.equal(b.posted.length, 2);
  }
});

test('Esc, a cancelled pointer, a new press or edit mode off cancel the carry on both sides', () => {
  for (const why of ['escape', 'cancelled', 'unloaded', 'off'] as const) {
    const b = bench();
    out(b);
    b.session.cancel(why);
    assert.deepEqual(b.posted, [carry('out', -20, 120), carry('cancel', -20, 120)], why);
    assert.deepEqual(b.log, ['started', 'ended']);
    assert.deepEqual(b.heard, [`end ${why} lost`]);
  }
  const b = bench();
  out(b);
  b.session.press(MOVE, at(5, 5), false);
  assert.deepEqual(b.posted, [carry('out', -20, 120), carry('cancel', -20, 120)]);
  assert.deepEqual(b.heard, ['end new-press lost']);
});

test('a release past the edge tells the end there, and drops nothing in the frame', () => {
  const b = bench();
  out(b);
  b.set.down = UP;
  b.session.release(at(-60, 140));
  assert.deepEqual(b.posted, [carry('out', -20, 120), carry('end', -60, 140, UP)]);
  assert.deepEqual(b.log, ['started', 'ended']);
  assert.deepEqual(b.heard, ['end released kept']);
});

test('each carry says whether Alt was held at the pointer event that made it: a copy', () => {
  const b = bench();
  b.session.press(MOVE, at(100, 100), false);
  b.session.move(at(100, 120));
  b.set.down = ALT;
  b.session.move(at(-20, 120));
  b.set.down = HELD;
  b.session.move(at(-30, 120));
  b.paint();
  b.set.down = ALT;
  b.session.move(at(50, 60));
  b.session.move(at(-20, 60));
  b.set.down = { buttons: 0, alt: true };
  b.session.release(at(-20, 60));
  assert.deepEqual(b.posted, [
    carry('out', -20, 120, ALT),
    carry('move', -30, 120),
    carry('in', 50, 60, ALT),
    carry('out', -20, 60, ALT),
    carry('end', -20, 60, { buttons: 0, alt: true }),
  ]);
});

test('dropped or cancelled by the page, the frame puts the drag away and posts nothing', () => {
  const ends = { dropped: 'end released kept', cancelled: 'end escape lost' } as const;
  for (const how of ['dropped', 'cancelled'] as const) {
    const b = bench();
    out(b);
    b.session.carried(how);
    assert.equal(b.session.active(), false);
    assert.deepEqual(b.posted, [carry('out', -20, 120)], how);
    assert.deepEqual(b.log, ['started', 'ended']);
    assert.deepEqual(b.heard, [ends[how]]);
    // A release the frame still hears afterwards does nothing.
    b.session.release(at(-60, 140));
    assert.deepEqual(b.posted, [carry('out', -20, 120)]);
  }
});

test('a move the page took out onto the board ends the drag, and the frame hides what it dragged', () => {
  const b = bench();
  out(b);
  assert.equal(b.session.carried('taken'), true);
  assert.equal(b.session.active(), false);
  assert.deepEqual(b.posted, [carry('out', -20, 120)]);
  assert.deepEqual(b.log, ['started', 'ended']);
  assert.deepEqual(b.heard, ['end released kept']);
  // Dropped (a copy, or into another card), cancelled or back: nothing hides.
  for (const how of ['dropped', 'cancelled', 'back'] as const) {
    const other = bench();
    out(other);
    assert.equal(other.session.carried(how), false, how);
  }
  // With no carry running nothing was taken.
  assert.equal(bench().session.carried('taken'), false);
});

test('a release the frame heard itself (it holds the pointer) is still taken when the page says so', () => {
  const b = bench();
  out(b);
  b.set.down = UP;
  b.session.release(at(-60, 140));
  assert.equal(b.session.active(), false);
  // The page let it go on the board: the frame hides what it dragged, once.
  assert.equal(b.session.carried('taken'), true);
  assert.equal(b.session.carried('taken'), false);
  // A copy the page let go: nothing hides.
  const copy = bench();
  out(copy);
  copy.set.down = UP;
  copy.session.release(at(-60, 140));
  assert.equal(copy.session.carried('dropped'), false);
  assert.deepEqual(copy.heard, ['end released kept'], 'its end is told once');
});

test('back over the card, the page says so and the frame shows its slots again', () => {
  const b = bench();
  out(b);
  b.session.carried('back');
  assert.equal(b.session.out(), false);
  assert.deepEqual(b.shown, [LINE, null, LINE]);
  b.session.move(at(60, 80));
  b.session.release(at(60, 80));
  assert.deepEqual(
    b.posted.map((message) => message.type),
    ['carry', 'drop'],
  );
});

test('an answer with no carry running changes nothing', () => {
  const b = bench();
  b.session.carried('dropped');
  b.session.press(MOVE, at(100, 100), false);
  b.session.move(at(100, 120));
  for (const how of ['dropped', 'cancelled', 'back'] as const) b.session.carried(how);
  assert.equal(b.session.active(), true);
  assert.deepEqual(b.log, ['started']);
  assert.deepEqual(b.posted, []);
});

test('a drag the page forwards, a list item and a rectangle never leave the view', () => {
  const b = bench();
  b.session.begin({ kind: 'insert', label: 'Card' }, at(10, 10));
  b.session.move(at(-50, 10));
  assert.equal(b.session.out(), false);
  const item: Press = {
    kind: 'item',
    id: 'A:main/Stack/Card',
    item: 1,
    from: [1],
    pick: { id: 'A:main/Stack/Card', item: 1, path: [1] },
  };
  b.session.press(item, at(100, 100), false);
  b.session.move(at(-50, 100));
  b.session.press({ kind: 'rect' }, at(100, 100), false);
  b.session.move(at(-50, 100));
  assert.equal(b.session.out(), false);
  assert.ok(!b.posted.some((message) => message.type === 'carry'));
});

test('every carry the frame posts is one the studio accepts', () => {
  const b = bench();
  out(b);
  b.session.move(at(-40, 130));
  b.paint();
  b.session.move(at(50, 60));
  b.session.move(at(-9000, 40000));
  b.set.down = { buttons: 0, alt: true };
  b.session.release(at(-9000, 40000));
  assert.deepEqual(
    b.posted.map((message) => (message.type === 'carry' ? message.phase : message.type)),
    ['out', 'move', 'in', 'out', 'end'],
  );
  for (const message of b.posted) assert.deepEqual(parseEditFrame(message, 'c1'), message);
});
