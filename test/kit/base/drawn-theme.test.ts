// `drawnProperties` and the base made of them (`drawnBase`): which custom properties of the drawn
// pages' roots are the system's theme, and how one that holds bare channels becomes a token.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drawnBase } from '../../../src/kit/app/new-base.ts';
import { drawnProperties } from '../../../src/kit/domain/base/drawn-theme.ts';
import type { ThemeProperty } from '../../../src/kit/domain/base/theme-sheet.ts';

const INK: ThemeProperty = { name: '--acme-ink', value: '#111111' };
const GAP: ThemeProperty = { name: '--acme-gap', value: '8px' };

const named = (pages: ThemeProperty[][], components: string[] = ['Card']): string[] =>
  drawnProperties(pages, components).map((one) => one.name);

test('a property on more than half of the pages is of the theme; one on half of them is not', () => {
  assert.deepEqual(named([[INK, GAP], [INK, GAP], [INK], []]), ['--acme-ink']);
});

test('a property several pages hold comes once, with the value it was first met with', () => {
  assert.deepEqual(drawnProperties([[GAP], [{ ...GAP, value: '9px' }]], ['Card']), [GAP]);
});

test("a component's own properties, named after it with values of several types, are left out", () => {
  const page: ThemeProperty[] = [
    INK,
    { name: '--acme-button-padding', value: '4px' },
    { name: '--acme-button-ink', value: '#ffffff' },
    { name: '--date-picker-radius', value: '2px' },
    { name: '--date-picker-ground', value: '#eeeeee' },
    { name: '--datepicker-gap', value: '2px' },
    { name: '--datepicker-ink', value: '#eeeeee' },
  ];
  assert.deepEqual(named([page], ['Button', 'DatePicker']), ['--acme-ink']);
  // Twin: the same page in a kit without those components.
  assert.equal(named([page], ['Card']).length, page.length);
});

test("properties of one type stay, though they start with a component's name: a scale, a colour", () => {
  const page: ThemeProperty[] = [
    { name: '--text-sm', value: '14px' },
    { name: '--text-lg', value: '18px' },
    { name: '--card', value: '#ffffff' },
    { name: '--card-ink', value: '#111111' },
  ];
  assert.deepEqual(
    named([page], ['Text', 'Card']),
    page.map((one) => one.name),
  );
});

test('a property of bare channels is a colour token on its own value, mapped to nothing', () => {
  const base = drawnBase(
    [
      [
        GAP,
        { name: '--acme-primary', value: 'rgb(24, 103, 192)', valueOnly: true },
        { name: '--acme-surface', value: 'hsl(0 0% 100%)', valueOnly: true },
      ],
    ],
    ['Card'],
  );
  const text = (path: string): unknown =>
    JSON.parse(base?.files.find((file) => file.path === path)?.text ?? 'null');
  assert.deepEqual(text('json/tokens.json'), {
    space: { $type: 'dimension', gap: { $value: { value: 8, unit: 'px' } } },
    color: {
      $type: 'color',
      primary: { $value: { colorSpace: 'srgb', components: [0.094118, 0.403922, 0.752941] } },
      surface: { $value: { colorSpace: 'srgb', components: [1, 1, 1] } },
    },
  });
  assert.deepEqual(text('json/css-var-map.json'), { 'space.gap': '--acme-gap' });
  assert.equal(base?.count, 3);
});

test('a theme that stands on no root gives its tokens with no map and no font of its own', () => {
  const page: ThemeProperty[] = [
    { ...INK, valueOnly: true },
    { name: '--acme-font', value: 'Acme Sans, sans-serif', valueOnly: true },
  ];
  const base = drawnBase([page], ['Card']);
  assert.equal(base?.count, 2);
  assert.equal(base?.cssVars, undefined);
  assert.deepEqual(
    base?.files.map((file) => file.path),
    ['json/tokens.json', 'styles/page.css'],
  );
  assert.equal(base?.files[1]?.text.includes('--acme-font'), false);
});

test('pages that give no token give no base', () => {
  assert.equal(drawnBase([[{ name: '--acme-opacity', value: '0.5' }]], ['Card']), undefined);
  assert.equal(drawnBase([], ['Card']), undefined);
});
