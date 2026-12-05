import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hslToSrgb, oklchToSrgb } from '../../../src/kit/domain/color-space.ts';

const close = (actual: number, expected: number): void =>
  assert.ok(Math.abs(actual - expected) < 1e-4, `${actual} is not ${expected}`);

test('oklch white, black and a mid grey give their hex', () => {
  const white = oklchToSrgb(1, 0, 0);
  assert.equal(white.hex, '#ffffff');
  assert.equal(white.alpha, 1);
  for (const channel of white.components) close(channel, 1);
  const black = oklchToSrgb(0, 0, 0);
  assert.equal(black.hex, '#000000');
  for (const channel of black.components) close(channel, 0);
  assert.equal(oklchToSrgb(0.5, 0, 0).hex, '#636363');
});

test('an oklch colour outside sRGB is clipped and keeps its alpha', () => {
  const loud = oklchToSrgb(0.7, 0.4, 30, 0.4);
  assert.equal(loud.alpha, 0.4);
  for (const channel of loud.components) assert.ok(channel >= 0 && channel <= 1, `${channel}`);
  assert.equal(loud.components[0], 1);
  assert.match(loud.hex, /^#[0-9a-f]{6}$/);
  assert.equal(loud.hex.slice(1, 3), 'ff');
});

test('a none hue reads as 0', () => {
  assert.deepEqual(oklchToSrgb(0.6, 0.1, 'none'), oklchToSrgb(0.6, 0.1, 0));
});

test('hsl gives its hex', () => {
  assert.equal(hslToSrgb(0, 100, 50).hex, '#ff0000');
  assert.equal(hslToSrgb(120, 100, 25).hex, '#008000');
  assert.equal(hslToSrgb(0, 0, 100).hex, '#ffffff');
  const veil = hslToSrgb(240, 100, 50, 0.25);
  assert.equal(veil.hex, '#0000ff');
  assert.equal(veil.alpha, 0.25);
  const [red, green, blue] = hslToSrgb(0, 100, 50).components;
  close(red, 1);
  close(green, 0);
  close(blue, 0);
});
