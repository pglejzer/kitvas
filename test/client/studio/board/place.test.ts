import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_REACH } from '../../../../client/channel/protocol.ts';
import {
  boardData,
  cutOf,
  DROP_ROOM,
  placeOf,
  scrolledArea,
  spread,
  worldPoint,
} from '../../../../client/studio/board/place.ts';
import { PAD, placeWorld } from '../../../../client/studio/canvas/zoom.ts';
import { MAX_PLACE } from '../../../../src/shared/values/board.ts';

const CHANNEL = 'c'.repeat(22);

test("a pointer at the world's zoom gives whole world pixels", () => {
  const card = { left: 100, top: 60 };
  assert.deepEqual(worldPoint({ x: 100, y: 60 }, card, 0.5), { x: 0, y: 0 });
  assert.deepEqual(worldPoint({ x: 150, y: 40 }, card, 0.5), { x: 100, y: -40 });
  assert.deepEqual(worldPoint({ x: 133.3, y: 61 }, card, 3), { x: 11, y: 0 });
  assert.deepEqual(worldPoint({ x: 120, y: 80 }, card, 0), { x: 20, y: 20 }, 'no zoom is 100 %');
});

test('a place past the range is kept in it', () => {
  assert.deepEqual(placeOf(MAX_PLACE + 1, -MAX_PLACE - 500), { x: MAX_PLACE, y: -MAX_PLACE });
  assert.deepEqual(placeOf(12.5, -0.6), { x: 13, y: -1 });
  assert.deepEqual(placeOf(Number.NaN, Number.POSITIVE_INFINITY), { x: 0, y: 0 });
  const far = worldPoint({ x: 1e9, y: -1e9 }, { left: 0, top: 0 }, 0.1);
  assert.deepEqual(far, { x: MAX_PLACE, y: -MAX_PLACE });
});

test('the scrolled area is the box around the cards and every thing plus the room to drop', () => {
  const cards = { width: 1280, height: 832 };
  assert.deepEqual(scrolledArea(cards, []), { x: 0, y: 0, width: 1280, height: 832 });
  const right = { x: 1400, y: 100, width: 320, height: 60 };
  assert.deepEqual(scrolledArea(cards, [right], 100), {
    x: 0,
    y: 0,
    width: 1820,
    height: 832,
  });
  const above = { x: -50, y: -300, width: 200, height: 40 };
  assert.deepEqual(scrolledArea(cards, [right, above]), {
    x: -50 - DROP_ROOM,
    y: -300 - DROP_ROOM,
    width: 1400 + 320 + DROP_ROOM + 50 + DROP_ROOM,
    height: 832 + 300 + DROP_ROOM,
  });
});

test('the cut is the box plus its reach', () => {
  const reach = { top: 4, right: 12, bottom: 20, left: 12 };
  assert.deepEqual(cutOf(320, 48, reach), {
    left: -12,
    top: -4,
    width: 344,
    height: 72,
    frame: { x: 12 - MAX_REACH, y: 4 - MAX_REACH },
  });
  // A box of no width (a thing the page cannot draw) shows nothing of the frame.
  const empty = cutOf(0, 0, { top: 0, right: 0, bottom: 0, left: 0 });
  assert.equal(empty.width, 0);
  assert.equal(empty.height, 0);
  assert.deepEqual(empty.frame, { x: -MAX_REACH, y: -MAX_REACH });
});

test('the world stays where the cards put it while the area fits beside them', () => {
  const room = { width: 1600, height: 900 };
  const cards = placeWorld(room, { width: 1280, height: 600 }, 1);
  const own = { x: 0, y: 0, width: 1280, height: 600 };
  for (const area of [own, { x: -100, y: -40, width: 1400, height: 700 }]) {
    const kept = spread(cards, area, 1);
    assert.deepEqual([kept.left, kept.top, kept.centred], [cards.left, cards.top, true]);
    assert.ok(kept.width <= room.width && kept.height <= room.height, 'nothing to scroll');
  }
  // To the right, past the room: the content grows, the cards stay.
  const wide = spread(cards, { ...own, width: 2000 }, 1);
  assert.deepEqual([wide.left, wide.top, wide.centred], [cards.left, cards.top, true]);
  assert.equal(wide.width, cards.left + 2000 + PAD.x);
});

test('an area past the left edge moves the world right by as much, and grows to one side', () => {
  const room = { width: 1600, height: 900 };
  const cards = placeWorld(room, { width: 1280, height: 600 }, 0.5);
  const area = { x: -2000, y: -100, width: 3280, height: 700 };
  const moved = spread(cards, area, 0.5);
  assert.equal(moved.left, PAD.x + 1000);
  assert.equal(moved.top, cards.top, 'the room above the cards holds 50 pixels');
  assert.equal(moved.width, moved.left + 640 + PAD.x);
  assert.equal(moved.centred, false);
});

test('the board of the page reads only whole things with a channel each', () => {
  const thing = { name: 'PriceCard', x: -40, y: 120, box: 320, card: 1280, channel: CHANNEL };
  assert.deepEqual(boardData(JSON.stringify([thing])), [
    { thing: { name: 'PriceCard', x: -40, y: 120, box: 320, card: 1280 }, channel: CHANNEL },
  ]);
  const bad = [
    { ...thing, name: 'price' },
    { ...thing, name: 'Other', x: 1.5 },
    { ...thing, name: 'Other', y: MAX_PLACE + 1 },
    { ...thing, name: 'Other', box: 0 },
    { ...thing, name: 'Other', card: 3000 },
    { ...thing, name: 'Other', channel: 'short' },
    'PriceCard',
    null,
  ];
  assert.deepEqual(boardData(JSON.stringify(bad)), []);
  assert.equal(boardData(JSON.stringify([thing, thing])).length, 1, 'a name once');
  for (const text of [undefined, '', '{', '{}', 'null']) assert.deepEqual(boardData(text), []);
});
