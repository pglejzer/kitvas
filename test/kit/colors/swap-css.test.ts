// The swap in the kit's CSS: a swapped colour becomes a variable with the old colour behind it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { swapColors } from '../../../src/kit/domain/colors/swap-css.ts';
import type { ThemeSwaps } from '../../../src/kit/domain/colors/swaps.ts';

const SWAPS: ThemeSwaps = {
  dark: [
    { color: '#ffffff', role: 'ground', value: '#161616' },
    { color: '#ffffff', role: 'ground', at: '.toggle__knob', value: '#f4f4f4' },
  ],
};

test('a swapped colour becomes a variable; the swap of a class wins in the rules that name it', () => {
  assert.equal(
    swapColors('.card{background:#fff}.toggle__knob{background:#fff}', SWAPS),
    '.card{background:var(--kit-swap-ground-ffffff, #fff)}.toggle__knob{background:var(--kit-swap-ground-ffffff-toggle__knob, #fff)}',
  );
});

test('the class is a whole name', () => {
  assert.equal(
    swapColors('.toggle__knob-row{background:#fff}.a .toggle__knob:hover{background:#fff}', SWAPS),
    '.toggle__knob-row{background:var(--kit-swap-ground-ffffff, #fff)}.a .toggle__knob:hover{background:var(--kit-swap-ground-ffffff-toggle__knob, #fff)}',
  );
});

test('a colour with no swap, in another role or unread stays as it is', () => {
  const css =
    '/* #fff */.a{color:#fff;background:#000 url("#fff")}.b{background:rgb(255 255 255 / var(--o))}';
  assert.equal(swapColors(css, SWAPS), css);
});

test("a system's own variable is swapped by its name", () => {
  assert.equal(
    swapColors(':root{--acme-surface:white;--acme-ink:white}', {
      dark: [{ color: '#ffffff', role: '--acme-surface', value: '#161616' }],
    }),
    ':root{--acme-surface:var(--kit-swap---acme-surface-ffffff, white);--acme-ink:white}',
  );
});

test('no swaps give the same text', () => {
  const css = '.card{background:#fff}';
  assert.equal(swapColors(css, {}), css);
  assert.equal(swapColors(css, { dark: [] }), css);
});
