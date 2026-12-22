import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { FlatToken } from '../../../src/kit/index.ts';
import { kitColors } from '../../../src/studio/views/kit-colors.ts';

const color = (path: string, r: number, g: number, b: number, alpha?: number): FlatToken => ({
  path: path.split('.'),
  type: 'color',
  value: {
    colorSpace: 'srgb',
    components: [r, g, b],
    ...(alpha === undefined ? {} : { alpha }),
  },
});

test('the strongest lead colour comes first, then other hues, then the greys', () => {
  const tokens = [
    color('color.red', 1, 0, 0),
    color('color.primary', 0.2, 0.4, 0.8),
    color('color.green', 0, 0.8, 0),
    color('color.ink', 0.1, 0.1, 0.1),
    color('color.mist', 0.6, 0.6, 0.6),
    color('color.line', 0.8, 0.8, 0.8),
  ];
  assert.deepEqual(kitColors(tokens), ['#3366cc', '#ff0000', '#00cc00', '#1a1a1a', '#cccccc']);
});

test('two near hues give one, and a colour with an alpha gives none', () => {
  const tokens = [
    color('color.one', 1, 0, 0),
    color('color.two', 0.9, 0.2, 0),
    color('color.veil', 0, 0, 1, 0.5),
  ];
  assert.deepEqual(kitColors(tokens), ['#ff0000']);
});

test('with no strong colour the greys are what is left, and no token gives nothing', () => {
  assert.deepEqual(
    kitColors([color('color.primary', 0.3, 0.3, 0.3), color('color.paper', 0.9, 0.9, 0.9)]),
    ['#4d4d4d', '#e6e6e6'],
  );
  assert.deepEqual(kitColors([]), []);
});
