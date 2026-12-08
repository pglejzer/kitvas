import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_REACH } from '../../../../client/channel/protocol.ts';
import {
  CLEAR_AROUND,
  clearAround,
  cornerShift,
  paintOut,
  reachOf,
  shownOf,
  sizeOf,
  thingOf,
} from '../../../../client/frame/page/thing.ts';

const PLAIN = { style: 'none', width: 0, offset: 0 };

test('a frame is asked for a thing by its name, the width of its box and whether it hugs', () => {
  const card = thingOf('?state=filled&thing=PriceCard&box=320');
  assert.deepEqual(card, { name: 'PriceCard', box: 320, fit: false });
  assert.deepEqual(thingOf('?box=2560&thing=A'), { name: 'A', box: 2560, fit: false });
  assert.deepEqual(thingOf('?thing=A&box=320&fit=1'), { name: 'A', box: 320, fit: true });
  for (const search of [
    '',
    '?state=filled',
    '?thing=PriceCard',
    '?thing=priceCard&box=320',
    '?thing=Price-Card&box=320',
    '?thing=PriceCard&box=0',
    '?thing=PriceCard&box=2561',
    '?thing=PriceCard&box=12.5',
    '?thing=PriceCard&box=wide',
  ]) {
    assert.equal(thingOf(search), undefined, search);
  }
});

test('the page shows its thing, nothing of a build without it, or nothing since its render threw', () => {
  assert.equal(shownOf('shown'), 'shown');
  assert.equal(shownOf('threw'), 'threw');
  for (const mark of ['missing', undefined, '', 'other']) assert.equal(shownOf(mark), 'missing');
});

test('a box is told in whole pixels, rounded up, and an element not there has none', () => {
  // A visually hidden text (absolute, clipped) has its text's box though its root has no height.
  assert.deepEqual(sizeOf({ width: 180.2, height: 17.5 }), { width: 181, height: 18 });
  assert.deepEqual(sizeOf({ width: 320, height: 0 }), { width: 320, height: 0 });
  assert.deepEqual(sizeOf(undefined), { width: 0, height: 0 });
});

test("the body takes back what a margin moved the root from the room's corner", () => {
  const none = { x: 0, y: 0 };
  const corner = { left: MAX_REACH, top: MAX_REACH };
  assert.deepEqual(cornerShift(corner, none), none);
  // A paragraph's 13px margin went through the root that holds it: the root stands 13px lower.
  assert.deepEqual(cornerShift({ left: MAX_REACH, top: MAX_REACH + 13 }, none), { x: 0, y: -13 });
  // Measured again with that on the body, the root is at the corner and the body keeps it.
  assert.deepEqual(cornerShift(corner, { x: 0, y: -13 }), { x: 0, y: -13 });
  // The margin grew by 7px and one of 8px came on the left: each difference is added.
  const moved = { left: MAX_REACH + 8, top: MAX_REACH + 7 };
  assert.deepEqual(cornerShift(moved, { x: 0, y: -13 }), { x: -8, y: -20 });
  // A margin that went: the root stands higher than the corner, and the body gives it back.
  assert.deepEqual(cornerShift({ left: MAX_REACH, top: MAX_REACH - 13 }, { x: 0, y: -13 }), none);
});

test('an outer shadow and an outline paint past the box; an inset shadow does not', () => {
  assert.deepEqual(paintOut('none', PLAIN), { top: 0, right: 0, bottom: 0, left: 0 });
  // 4px down, 12px of blur, 2px of spread: 10 above, 14 to each side, 18 below.
  assert.deepEqual(paintOut('rgba(0, 0, 0, 0.2) 0px 4px 12px 2px', PLAIN), {
    top: 10,
    right: 14,
    bottom: 18,
    left: 14,
  });
  const shadows = 'rgb(0, 0, 0) 6px 0px 0px 0px, rgba(0, 0, 0, 0.5) 0px 0px 0px 1px inset';
  const ring = { style: 'solid', width: 2, offset: 2 };
  assert.deepEqual(paintOut(shadows, ring), { top: 4, right: 6, bottom: 4, left: 4 });
});

test('the reach is how far the box and what it holds draw past the box, kept to the room', () => {
  const box = { top: 64, right: 384, bottom: 112, left: 64 };
  const none = { top: 0, right: 0, bottom: 0, left: 0 };
  assert.deepEqual(reachOf(box, []), none);
  assert.deepEqual(reachOf(box, [{ rect: box, out: none }]), none);
  const shadowed = { rect: box, out: { top: 10, right: 14.2, bottom: 18, left: 14 } };
  const wider = { rect: { top: 70, right: 400, bottom: 100, left: 80 }, out: none };
  assert.deepEqual(reachOf(box, [shadowed, wider]), { top: 10, right: 16, bottom: 18, left: 14 });
  const far = { rect: box, out: { top: 200, right: 0, bottom: Number.NaN, left: -5 } };
  assert.deepEqual(reachOf(box, [far]), { top: MAX_REACH, right: 0, bottom: 0, left: 0 });
});

test('a thing is its element alone: nothing around its root paints a background', () => {
  const set: string[] = [];
  const node = (name: string, parentElement: HTMLElement | null) =>
    ({
      parentElement,
      setAttribute: (attribute: string, value: string) => set.push(`${name} ${attribute}=${value}`),
    }) as unknown as HTMLElement;
  const page = node('html', null);
  const body = node('body', page);
  const provider = node('provider', body);
  clearAround(node('root', provider));
  // Marked, so the page's one rule clears them and can be lifted to read the ground they paint.
  assert.deepEqual(set, [
    'provider data-kitvas-around=',
    'body data-kitvas-around=',
    'html data-kitvas-around=',
  ]);
  assert.equal(CLEAR_AROUND, '[data-kitvas-around]{background:transparent!important}');
});
