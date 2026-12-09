// A drag of the frame's own pointer past the frame's view (plan 31, CB2): from there the page owns
// it, so the frame tells the page where the pointer is, and the page tells the frame how it ended.
// A list item goes past the view as a move of its copy (FX4), and a thing's element going home
// drops on a place of its list. The rest of the session's rules are in `drag.test.ts`.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type EditFrameMessage, parseEditFrame } from '../../../../client/channel/edit-protocol.ts';
import type { GestureLog } from '../../../../client/frame/drag/gesture/gesture-log.ts';
import type { Press } from '../../../../client/frame/drag/press.ts';
import { createSession, type Session } from '../../../../client/frame/drag/session.ts';
import type { ListSlot } from '../../../../client/frame/drag/slots/item-slots.ts';
import type { Box, Point, Slot } from '../../../../client/frame/drag/slots/slots.ts';
import type { CopyRead } from '../../../../src/shared/values/reads.ts';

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
/** The copies of one list item share this id. */
const PLAN = 'A:main/Stack/Card';
/** A press on the second copy of the list item. */
const ITEM: Press = {
  kind: 'item',
  id: PLAN,
  item: 1,
  from: [1],
  pick: { id: PLAN, item: 1, path: [1] },
};
/** That copy as a move: what goes past the view. */
const COPY = { kind: 'move', ids: [PLAN], item: 1, path: [1] };
/** Before the first copy: the dragged second item becomes the first. */
const FIRST: ListSlot = {
  to: 0,
  anchor: 0,
  place: 'before',
  line: { x: 4, y: 0, length: 120, axis: 'y' },
  list: 0,
  path: [0],
  box: VIEW,
};
/** What the indicator draws for that place. */
const AT_FIRST: Slot = { anchor: PLAN, place: 'before', line: FIRST.line, box: VIEW };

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
  /** `reads`: what the pressed copy had, as the page reads it. */
  set: { slot: Slot | null; itemSlot: ListSlot | null; down: Down; reads: CopyRead[] };
  /** Runs what waits for the next frame. */
  paint(): void;
};

function bench(): Bench {
  const posted: EditFrameMessage[] = [];
  const log: string[] = [];
  const shown: (Slot | null)[] = [];
  const heard: string[] = [];
  const waiting: (() => void)[] = [];
  const set: Bench['set'] = { slot: LINE, itemSlot: null, down: HELD, reads: [] };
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
    itemSlot: () => ({ slot: set.itemSlot, lists: [] }),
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
    previewItem: () => {
      log.push('previewItem');
    },
    view: () => VIEW,
    down: () => set.down,
    reads: () => set.reads,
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

test('a drag the page forwards and a rectangle never leave the view', () => {
  const b = bench();
  b.session.begin({ kind: 'insert', label: 'Card' }, at(10, 10));
  b.session.move(at(-50, 10));
  assert.equal(b.session.out(), false);
  b.session.press({ kind: 'rect' }, at(100, 100), false);
  b.session.move(at(-50, 100));
  assert.equal(b.session.out(), false);
  assert.ok(!b.posted.some((message) => message.type === 'carry'));
});

test('a list item past the view goes as a move of its copy, and back in it is the item', () => {
  const b = bench();
  b.session.press(ITEM, at(100, 100), false);
  b.session.move(at(100, 120));
  b.session.move(at(-20, 120));
  // The pick of the pressed copy comes first, as for any item; then the carry of that copy.
  assert.deepEqual(b.posted.slice(1), [{ ...carry('out', -20, 120), source: COPY }]);
  assert.equal(b.session.out(), true);
  // Back in the view it drags among its lists: let go there, it is reordered.
  b.set.itemSlot = FIRST;
  b.session.move(at(50, 60));
  assert.deepEqual(b.posted.at(-1), { ...carry('in', 50, 60), source: COPY });
  assert.equal(b.session.out(), false);
  assert.deepEqual(b.shown.at(-1), AT_FIRST);
  b.session.release(at(50, 60));
  assert.deepEqual(b.posted.at(-1), { ...head, type: 'reorder', id: PLAN, from: [1], to: [0] });
  assert.deepEqual(b.log, ['started', 'ended', 'previewItem']);
  for (const message of b.posted) assert.deepEqual(parseEditFrame(message, 'c1'), message);
});

test('a carried item the page took out hides; back over its card it is the item again', () => {
  const taken = bench();
  taken.session.press(ITEM, at(100, 100), false);
  taken.session.move(at(-20, 120));
  assert.equal(taken.session.carried('taken'), true);
  assert.equal(taken.session.active(), false);
  assert.deepEqual(taken.log, ['started', 'ended']);
  // The page says the pointer is back: the item shows its place among its lists again.
  const back = bench();
  back.set.itemSlot = FIRST;
  back.session.press(ITEM, at(100, 100), false);
  back.session.move(at(-20, 120));
  assert.equal(back.session.carried('back'), false);
  assert.equal(back.session.out(), false);
  assert.deepEqual(back.shown.at(-1), AT_FIRST);
  back.session.release(at(50, 60));
  assert.equal(back.posted.at(-1)?.type, 'reorder');
});

const CELL = 'A:main/Stack/Card/Cell';
const OUT = { id: CELL, item: 1, path: [1] };
/** The selected element that cannot move, as a move: what a press with `out` goes past the view as. */
const CELL_COPY = { kind: 'move', ids: [CELL], item: 1, path: [1] };

// Failed while a press had no `out`: past the view it went as the item's own copy.
test('an item press with `out` goes past the view as a move of that element, and back it is the item', () => {
  const b = bench();
  b.session.press({ ...ITEM, out: OUT }, at(100, 100), false);
  b.session.move(at(100, 120));
  b.session.move(at(-20, 120));
  assert.deepEqual(b.posted.slice(1), [{ ...carry('out', -20, 120), source: CELL_COPY }]);
  b.set.itemSlot = FIRST;
  b.session.move(at(50, 60));
  assert.deepEqual(b.posted.at(-1), { ...carry('in', 50, 60), source: CELL_COPY });
  assert.deepEqual(b.shown.at(-1), AT_FIRST);
  b.session.release(at(50, 60));
  assert.deepEqual(b.posted.at(-1), { ...head, type: 'reorder', id: PLAN, from: [1], to: [0] });
});

// Failed while a press had no `out`: a move went past the view as the element dragged in the page.
test('a move press with `out` goes past the view as a move of that element, and back it is the move', () => {
  const b = bench();
  b.session.press({ ...MOVE, out: OUT }, at(100, 100), false);
  b.session.move(at(-20, 120));
  assert.deepEqual(b.posted.at(-1), { ...carry('out', -20, 120), source: CELL_COPY });
  b.session.move(at(50, 60));
  assert.deepEqual(b.posted.at(-1), { ...carry('in', 50, 60), source: CELL_COPY });
  b.session.release(at(50, 60));
  const drop = { ...head, type: 'drop', source: SOURCE, anchor: LINE.anchor, place: 'before' };
  assert.deepEqual(b.posted.at(-1), drop);
});

// Failed while a rectangle had no `out`: past the view it stayed a rectangle.
test('a rectangle press with `out` goes past the view as a carry of that element, and back it is the rectangle again', () => {
  const b = bench();
  b.session.press({ kind: 'rect', out: OUT }, at(100, 100), false);
  b.session.move(at(100, 120));
  assert.deepEqual(b.posted, []);
  b.session.move(at(-20, 120));
  assert.deepEqual(b.posted, [{ ...carry('out', -20, 120), source: CELL_COPY }]);
  assert.equal(b.session.out(), true);
  b.session.move(at(50, 60));
  assert.deepEqual(b.posted.at(-1), { ...carry('in', 50, 60), source: CELL_COPY });
  assert.equal(b.session.out(), false);
  // Back in the page it draws the rectangle: a further move carries nothing.
  const count = b.posted.length;
  b.session.move(at(60, 70));
  assert.equal(b.posted.length, count);
});

test('a rectangle press with no `out` stays a rectangle past the view', () => {
  const b = bench();
  b.session.press({ kind: 'rect' }, at(100, 100), false);
  b.session.move(at(100, 120));
  b.session.move(at(-20, 120));
  assert.deepEqual(b.posted, []);
  assert.equal(b.session.out(), false);
});

test('a move of one copy carries that copy; one of an element in no list names none', () => {
  const b = bench();
  const copy: Press = { kind: 'move', ids: [PLAN], pick: { id: PLAN, item: 1, path: [1] } };
  b.session.press(copy, at(100, 100), false);
  b.session.move(at(-20, 120));
  assert.deepEqual(b.posted.at(-1), { ...carry('out', -20, 120), source: COPY });
  // In the card it drops as any move: the page writes the move of the template from its ids.
  b.session.move(at(50, 60));
  b.session.release(at(50, 60));
  const drop = { ...head, type: 'drop', source: COPY, anchor: LINE.anchor, place: 'before' };
  assert.deepEqual(b.posted.at(-1), drop);
  assert.deepEqual(parseEditFrame(drop, 'c1'), drop);
  const plain = bench();
  const alone: Press = { kind: 'move', ids: ['A:main/Card'], pick: { id: 'A:main/Card' } };
  plain.session.press(alone, at(100, 100), false);
  plain.session.move(at(-20, 120));
  assert.deepEqual(plain.posted.at(-1), carry('out', -20, 120));
});

test("a thing's element going home drops on a place of its list, with no preview", () => {
  const b = bench();
  const source = { kind: 'move' as const, ids: ['board/Link1:div/Link'], list: PLAN };
  b.set.slot = { ...LINE, anchor: PLAN, place: 'after', path: [2] };
  b.session.begin(source, at(50, 60));
  b.session.release(at(50, 60));
  const drop = { ...head, type: 'drop', source, anchor: PLAN, place: 'after', path: [2] };
  assert.deepEqual(b.posted, [drop]);
  assert.deepEqual(parseEditFrame(drop, 'c1'), drop);
  // The template renders the entry once it is back: the build shows it, no preview does.
  assert.deepEqual(b.log, ['started', 'ended']);
  assert.deepEqual(b.heard, ['end released kept']);
});

test("the pressed copy's values go with the `out` only, and only when there are some", () => {
  const b = bench();
  const reads: CopyRead[] = [
    { id: PLAN, slot: 'title', value: 'Team' },
    { id: PLAN, slot: 0, value: 3 },
  ];
  b.set.reads = reads;
  const copy: Press = { kind: 'move', ids: [PLAN], pick: { id: PLAN, item: 1, path: [1] } };
  b.session.press(copy, at(100, 100), false);
  b.session.move(at(-20, 120));
  b.session.move(at(-30, 120));
  b.paint();
  b.set.down = UP;
  b.session.release(at(-30, 120));
  // The pick of the pressed copy comes first.
  assert.deepEqual(b.posted.slice(1), [
    { ...carry('out', -20, 120), source: COPY, reads },
    { ...carry('move', -30, 120), source: COPY },
    { ...carry('end', -30, 120, UP), source: COPY },
  ]);
  for (const message of b.posted) assert.deepEqual(parseEditFrame(message, 'c1'), message);
  // None read: the `out` names none.
  const plain = bench();
  out(plain);
  assert.deepEqual(plain.posted, [carry('out', -20, 120)]);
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
