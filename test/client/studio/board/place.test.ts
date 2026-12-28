import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_REACH } from '../../../../client/channel/protocol.ts';
import {
  boardData,
  cutOf,
  drawnX,
  placedX,
  placeOf,
  spread,
  worldPoint,
} from '../../../../client/studio/board/place.ts';
import { PAD, placeWorld } from '../../../../client/studio/canvas/zoom.ts';
import { MAX_PLACE } from '../../../../src/shared/values/board.ts';

const CHANNEL = 'c'.repeat(22);

test('a thing shown at the width it was taken at, alone, lies at its place', () => {
  const alone = { left: 0, right: 390 };
  for (const x of [-300, 0, 200, 389, 390, 460]) assert.equal(drawnX(x, 390, alone), x);
});

test('on a wider page a thing right of it keeps its distance from the right edge, left of it from the left', () => {
  const wide = { left: 0, right: 1280 };
  assert.equal(drawnX(460, 390, wide), 1350);
  assert.equal(drawnX(-300, 390, wide), -300);
  // Under the page it keeps its share of the width: the middle stays the middle.
  assert.equal(drawnX(195, 390, wide), 640);
  // Every width: the cards reach left of the lead frame too.
  assert.equal(drawnX(-300, 390, { left: -1200, right: 1280 }), -1500);
});

test('a place drawn on any page reads back as the place, and a drop past the edges keeps its distance', () => {
  const spans = [
    { left: 0, right: 390 },
    { left: 0, right: 1280 },
    { left: -1200, right: 1280 },
  ];
  for (const span of spans) {
    for (const x of [-300, 0, 195, 390, 460])
      assert.equal(placedX(drawnX(x, 390, span), 390, span), x);
  }
  assert.equal(placedX(1350, 390, { left: 0, right: 1280 }), 460);
  assert.equal(placedX(641, 390, { left: 0, right: 1280 }), 195);
  // Cards not laid out yet (no width): the place is the drawn point.
  assert.equal(drawnX(460, 390, { left: 0, right: 0 }), 460);
  assert.equal(placedX(460, 390, { left: 0, right: 0 }), 460);
});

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

test('a thing keeps the place it came from and the variant it shows; a mark that does not read is left off', () => {
  const home = { anchor: 'sections/Hero:section/h1', place: 'after' };
  const variant = { request: 'r1', index: 2 };
  const thing = { name: 'PriceCard', x: 0, y: 0, box: 320, card: 1280, channel: CHANNEL };
  assert.deepEqual(boardData(JSON.stringify([{ ...thing, home, variant, fit: true }]))[0]?.thing, {
    name: 'PriceCard',
    x: 0,
    y: 0,
    box: 320,
    card: 1280,
    home,
    variant,
    fit: true,
  });
  const odd = {
    ...thing,
    home: { anchor: 'x', place: 'inside' },
    variant: { request: 'r1' },
    fit: 'yes',
  };
  assert.deepEqual(boardData(JSON.stringify([odd]))[0]?.thing, {
    name: 'PriceCard',
    x: 0,
    y: 0,
    box: 320,
    card: 1280,
  });
});

test('a home keeps the copy of its lists it was; one whose path does not read is no home', () => {
  const thing = { name: 'Link1', x: 0, y: 0, box: 96, card: 1280, channel: CHANNEL };
  const home = { anchor: 'sections/Nav:nav/ul/li/Link', place: 'after', path: [2] };
  assert.deepEqual(boardData(JSON.stringify([{ ...thing, home }]))[0]?.thing.home, home);
  for (const path of [[-1], [1.5], ['2'], 2, Array.from({ length: 9 }, () => 0)]) {
    const read = boardData(JSON.stringify([{ ...thing, home: { ...home, path } }]))[0];
    assert.equal(read?.thing.home, undefined, JSON.stringify(path));
  }
});

test('a home keeps the whitespace its element left with; one that is not whitespace is left off', () => {
  const thing = { name: 'Link1', x: 0, y: 0, box: 96, card: 1280, channel: CHANNEL };
  const home = { anchor: 'sections/Terms:section/Text', place: 'last' };
  const spaced = { ...home, gap: { before: ' ' } };
  assert.deepEqual(boardData(JSON.stringify([{ ...thing, home: spaced }]))[0]?.thing.home, spaced);
  for (const gap of [{ before: 'x' }, { after: '' }, { before: ' ', after: ' ' }, '\n']) {
    const read = boardData(JSON.stringify([{ ...thing, home: { ...home, gap } }]))[0];
    assert.deepEqual(read?.thing.home, home, JSON.stringify(gap));
  }
});

test('a detached copy keeps the element it came from and its literals; one that does not read is left off', () => {
  const thing = { name: 'Badge1', x: 0, y: 0, box: 96, card: 1280, channel: CHANNEL };
  const origin = {
    id: 'sections/roster/RosterRow:li/Badge',
    reads: [
      { element: 0, slot: 'size', expression: 'dense ? 24 : 32', value: 24 },
      { element: 0, slot: 1, expression: 'member.role', value: 'Lead' },
      { element: 1, slot: 'away', expression: 'member.away', value: null },
    ],
  };
  assert.deepEqual(boardData(JSON.stringify([{ ...thing, origin }]))[0]?.thing.origin, origin);
  const read = origin.reads[0];
  for (const bad of [
    { reads: [] },
    { id: 7, reads: [] },
    { ...origin, reads: 'x' },
    { ...origin, reads: [{ ...read, element: -1 }] },
    { ...origin, reads: [{ ...read, slot: true }] },
    { ...origin, reads: [{ ...read, expression: 1 }] },
    { ...origin, reads: [{ ...read, value: {} }] },
  ]) {
    const placed = boardData(JSON.stringify([{ ...thing, origin: bad }]))[0];
    assert.equal(placed?.thing.origin, undefined, JSON.stringify(bad));
  }
});

test('a thing that stands its element in its ancestors keeps which element it holds; one that is no id is left off', () => {
  const thing = { name: 'Avatar1', x: 0, y: 0, box: 32, card: 390, channel: CHANNEL };
  const held = 'board/Avatar1:div/ListItem/Avatar';
  assert.equal(boardData(JSON.stringify([{ ...thing, held }]))[0]?.thing.held, held);
  assert.equal(boardData(JSON.stringify([{ ...thing, held: 7 }]))[0]?.thing.held, undefined);
});

test("a home keeps the names its page's kit import held; names that do not read are left off", () => {
  const thing = { name: 'Select1', x: 0, y: 0, box: 96, card: 1280, channel: CHANNEL };
  const home = { anchor: 'sections/Tools:section/Text', place: 'after' };
  const named = { ...home, imported: ['Text', 'Select', 'Badge'] };
  assert.deepEqual(boardData(JSON.stringify([{ ...thing, home: named }]))[0]?.thing.home, named);
  for (const imported of [[], ['a b'], [1], 'Text']) {
    const read = boardData(JSON.stringify([{ ...thing, home: { ...home, imported } }]))[0];
    assert.deepEqual(read?.thing.home, home, JSON.stringify(imported));
  }
});
