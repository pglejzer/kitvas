import assert from 'node:assert/strict';
import { test } from 'node:test';
import { A11Y_GRAPHIC_CONTRAST } from '../../../src/checks/domain/guidelines/a11y.ts';
import type { Pixels } from '../../../src/checks/domain/kit/look-score.ts';
import { graphicShare } from '../../../src/checks/domain/page/graphics.ts';

type Rgb = [number, number, number];

const WIDTH = 12;
const HEIGHT = 8;
const BACKDROP: Rgb = [240, 240, 240];
const LIMITS = A11Y_GRAPHIC_CONTRAST.thresholds;

/** A 12 x 8 box of the backdrop: the first `core` pixels in `colour`, the next `edge` in `ring`. */
function box(core: number, colour: Rgb, edge = 0, ring: Rgb = BACKDROP): Pixels {
  const data = new Uint8Array(WIDTH * HEIGHT * 4);
  for (let at = 0; at < WIDTH * HEIGHT; at += 1) {
    const paint = at < core ? colour : at < core + edge ? ring : BACKDROP;
    data.set([...paint, 255], at * 4);
  }
  return { width: WIDTH, height: HEIGHT, data };
}

const bare = box(0, BACKDROP);
const negative = ([red, green, blue]: Rgb): Rgb => [255 - red, 255 - green, 255 - blue];
/** The graphic drawn inverted over the same backdrop, with no soft edge. */
const inverted = (colour: Rgb): Pixels => box(24, negative(colour));

test('a graphic barely lighter than its backdrop is covered and reads under the ratio', () => {
  const pale: Rgb = [250, 250, 250];
  assert.deepEqual(graphicShare(box(24, pale), bare, inverted(pale), LIMITS), {
    covered: 24,
    share: 1,
  });
});

test('a dark graphic on the same backdrop reads', () => {
  const dark: Rgb = [30, 30, 30];
  assert.deepEqual(graphicShare(box(24, dark), bare, inverted(dark), LIMITS), {
    covered: 24,
    share: 0,
  });
});

test('a graphic in the colour of its backdrop is found through the inverted shot', () => {
  assert.deepEqual(graphicShare(box(24, BACKDROP), bare, inverted(BACKDROP), LIMITS), {
    covered: 24,
    share: 1,
  });
});

test('a picture that draws its whole box is a picture, out of scope', () => {
  const pale: Rgb = [250, 250, 250];
  const all = WIDTH * HEIGHT;
  assert.deepEqual(graphicShare(box(all, pale), bare, box(all, negative(pale)), LIMITS), {
    covered: 0,
    share: 0,
  });
});

test('the soft edge of a graphic blends with its backdrop and does not count', () => {
  const dark: Rgb = [30, 30, 30];
  const shown = box(24, dark, 40, [200, 200, 200]);
  const drawnInverted = box(24, negative(dark), 40, [215, 215, 215]);
  assert.deepEqual(graphicShare(shown, bare, drawnInverted, LIMITS), { covered: 24, share: 0 });
});
