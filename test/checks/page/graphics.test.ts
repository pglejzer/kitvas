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

/** The box with each pixel in the colour `paint` gives it, or in the backdrop's. */
function drawn(paint: (x: number, y: number) => Rgb | undefined): Pixels {
  const pixels = box(0, BACKDROP);
  for (let at = 0; at < WIDTH * HEIGHT; at += 1) {
    const colour = paint(at % WIDTH, Math.floor(at / WIDTH));
    if (colour !== undefined) pixels.data.set(colour, at * 4);
  }
  return pixels;
}

const PALE: Rgb = [225, 235, 250];
const DARK: Rgb = [30, 30, 30];

test('a clear line that runs over a whole chart carries the pale area under it', () => {
  const chart = (line: Rgb, area: Rgb): Pixels =>
    drawn((x, y) => {
      // The line ends a row above the foot of the area, as where an axis starts under the lowest value.
      const top = HEIGHT - 2 - Math.floor((x * (HEIGHT - 1)) / WIDTH);
      return y < top ? undefined : y === top ? line : area;
    });
  const read = graphicShare(chart(DARK, PALE), bare, chart(negative(DARK), negative(PALE)), LIMITS);
  assert.deepEqual(read, { covered: 57, share: 0 });
});

test('a pale graphic with one dark spot still reads under the ratio', () => {
  const icon = (spot: Rgb, body: Rgb): Pixels =>
    drawn((x, y) => (x === 5 && y === 4 ? spot : x < 8 && y < 6 ? body : undefined));
  const read = graphicShare(icon(DARK, PALE), bare, icon(negative(DARK), negative(PALE)), LIMITS);
  assert.deepEqual(read, { covered: 48, share: 47 / 48 });
});

// A pale word read as carried: the box round a mark at one end and a dot at the other was its own.
test('a pale word between a dark mark and a dark dot still reads under the ratio', () => {
  const logo = (mark: Rgb, word: Rgb): Pixels =>
    drawn((x, y) => {
      if (y === 0 || y === HEIGHT - 1) return undefined;
      return x < 2 || (x === WIDTH - 1 && y === 4) ? mark : word;
    });
  const read = graphicShare(logo(DARK, PALE), bare, logo(negative(DARK), negative(PALE)), LIMITS);
  // Dark: the mark's 12 pixels and the dot, in all 6 rows but only 3 of the 12 columns.
  assert.deepEqual(read, { covered: 72, share: 59 / 72 });
});
