// `exportedTheme` and the base made of it (`exportedBase`): which of the objects a package exports is
// the theme its drawn examples paint with, and the tokens it gives.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { exportedBase } from '../../../src/kit/app/new-base.ts';
import { type ExportedObject, exportedTheme } from '../../../src/kit/domain/base/exported-theme.ts';
import type { ThemeProperty } from '../../../src/kit/domain/base/theme-sheet.ts';

const objectOf = (leaves: Record<string, string>): ExportedObject =>
  Object.entries(leaves).map(([path, value]) => ({ path: path.split('.'), value }));

const LIGHT = objectOf({
  name: 'light',
  'common.primaryColor': '#18a058',
  'common.textColor': '#333639',
  'common.dividerColor': '#efeff5',
  'common.fontSize': '14px',
  'common.borderRadius': '3px',
});
const DARK = objectOf({
  name: 'dark',
  'common.primaryColor': '#63e2b7',
  'common.textColor': '#ffffff',
  'common.dividerColor': '#efeff5',
});
const BUTTON = objectOf({ 'self.ground': '#18a058', 'self.ink': '#ffffff' });

/** As a browser writes them. */
const GREEN = 'rgb(24, 160, 88)';
const INK = 'rgb(51, 54, 57)';
const LINE = 'rgb(239, 239, 245)';
const PLAIN = ['rgb(0, 0, 0)', 'rgb(255, 255, 255)', 'rgba(0, 0, 0, 0)'];

test('the object whose colours the examples paint most is the theme, whichever order it stands in', () => {
  const painted = [...PLAIN, GREEN, INK, LINE, GREEN];
  const names = ['--name', '--common-primary-color', '--common-text-color'];
  for (const objects of [
    [LIGHT, DARK, BUTTON],
    [BUTTON, DARK, LIGHT],
  ]) {
    const theme = exportedTheme(objects, painted);
    assert.equal(theme.length, LIGHT.length);
    assert.deepEqual(
      theme.slice(0, 3).map((one) => one.name),
      names,
    );
  }
});

test('of two that share the count, the one with fewer leaves is the theme', () => {
  const inner = objectOf({ primaryColor: '#18a058', textColor: '#333639' });
  const names = exportedTheme([LIGHT, inner], [GREEN, INK]).map((one) => one.name);
  assert.deepEqual(names, ['--primary-color', '--text-color']);
});

test('one shared colour is no theme, and black, white and transparent count for nothing', () => {
  assert.deepEqual(exportedTheme([LIGHT], [GREEN]), []);
  // The same colour twice is one.
  assert.deepEqual(exportedTheme([objectOf({ a: '#18a058', b: '#18A058' })], [GREEN]), []);
  const plain = objectOf({ ink: '#000', ground: 'white', none: 'transparent', main: '#18a058' });
  assert.deepEqual(exportedTheme([plain], [...PLAIN, GREEN]), []);
  assert.equal(exportedBase([LIGHT], [], [GREEN]), undefined);
});

test('the leaves become tokens of their types, with no map and the page sheet of a kit with no theme', () => {
  const base = exportedBase(
    [
      objectOf({
        'common.primaryColor': '#18a058',
        'common.accent-1': '#333639',
        'common.fontSize': '14px',
        'common.borderRadius': '3px',
        'common.cubicBezier': 'cubic-bezier(.4, 0, .2, 1)',
        'common.fontFamily': 'Inter, sans-serif',
        'common.opacity': '0.5',
      }),
    ],
    [],
    [GREEN, INK],
  );
  assert.deepEqual(
    base?.files.map((file) => file.path),
    ['json/tokens.json', 'styles/page.css'],
  );
  assert.deepEqual(JSON.parse(base?.files[0]?.text ?? 'null'), {
    color: {
      $type: 'color',
      'primary-color': {
        $value: { colorSpace: 'srgb', components: [0.094118, 0.627451, 0.345098] },
      },
      'accent-1': { $value: { colorSpace: 'srgb', components: [0.2, 0.211765, 0.223529] } },
    },
    fontSize: { $type: 'dimension', 'font-size': { $value: { value: 14, unit: 'px' } } },
    radius: { $type: 'dimension', 'border-radius': { $value: { value: 3, unit: 'px' } } },
    easing: { $type: 'cubicBezier', 'cubic-bezier': { $value: [0.4, 0, 0.2, 1] } },
    font: { $type: 'fontFamily', 'font-family': { $value: ['Inter', 'sans-serif'] } },
  });
  // Nothing on the page has the theme's names, so its font is not read from one.
  assert.match(base?.files[1]?.text ?? '', /font-family: system-ui/);
  assert.equal(base?.cssVars, undefined);
  assert.equal(base?.count, 6);
});

test('the theme one page alone puts on its root counts as an object of the package; one on a class does not', () => {
  const page: ThemeProperty[] = [
    { name: '--acme-palette-primary', value: '#18a058' },
    { name: '--acme-palette-ink', value: '#333639' },
    { name: '--acme-palette-line', value: '#efeff5' },
    { name: '--acme-shape-borderRadius', value: '4px' },
  ];
  const shades = objectOf({ 'green.500': '#18a058', 'grey.800': '#333639' });
  const painted = [GREEN, INK, LINE];
  const base = exportedBase([shades], [[], page], painted);
  const colour = (...components: number[]): unknown => ({
    $value: { colorSpace: 'srgb', components },
  });
  assert.deepEqual(JSON.parse(base?.files[0]?.text ?? 'null'), {
    color: {
      $type: 'color',
      'palette-primary': colour(0.094118, 0.627451, 0.345098),
      'palette-ink': colour(0.2, 0.211765, 0.223529),
      'palette-line': colour(0.937255, 0.937255, 0.960784),
    },
    radius: { $type: 'dimension', 'shape-border-radius': { $value: { value: 4, unit: 'px' } } },
  });
  assert.equal(base?.cssVars, undefined);
  const onClass = page.map((one): ThemeProperty => ({ ...one, valueOnly: true }));
  assert.equal(exportedBase([shades], [onClass], painted)?.count, 2);
});
