// `unsetNames` and `themeSheet`: the custom properties a package's own sheets read with no fallback
// and set nowhere, and the sheet of another installed package that sets them. The packages are
// invented; a source is a fake of the files it holds.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { themeSheet, unsetNames } from '../../../../src/compile/domain/front/react/theme-sheet.ts';
import { fakeSource } from '../../fixtures/react-facts.ts';

/** A source whose shipped sheets read `--k-fg` and `--k-bg` (the second with a fallback). */
const reader = () =>
  fakeSource('fixture-ui', '1.0.0', {
    'package.json': JSON.stringify({ dependencies: { react: '^19.0.0' } }),
    'lib/a.css': '.a { color: var(--k-fg); background: var(--k-bg, #fff); }',
  });

/** A package that declares its sheet as `style` and holds it. */
const pack = (name: string, sheet: string, extra: Record<string, string> = {}) =>
  fakeSource(name, '3.0.0', {
    'package.json': JSON.stringify({ style: 'index.css' }),
    'index.css': sheet,
    ...extra,
  });

test('unsetNames: a name read with no fallback and set by none of the sheets, once each', () => {
  const source = fakeSource('fixture-ui', '1.0.0', {
    'lib/a.css': '.a { color: var(--k-fg); border-color: var(--k-fg); }',
    'lib/b.css':
      '.b { margin: var(--k-gap); padding: var(--k-pad, 2px); }\n:root { --k-gap: 1px; }',
  });
  assert.deepEqual(unsetNames(source), ['--k-fg']);
});

test('unsetNames: a name read inside calc() and a name set in a rule with several selectors', () => {
  const source = fakeSource('fixture-ui', '1.0.0', {
    'css/a.css': '.a { margin: calc(var(--k-gap) * 2); color: var(--k-ink); }',
    'css/b.css': '.b, .c:hover, [data-on] .d {\n  --k-gap: 4px;\n  width: 1px;\n}',
  });
  assert.deepEqual(unsetNames(source), ['--k-ink']);
});

test('unsetNames: a source that ships no sheet, or sets what it reads, has none', () => {
  assert.deepEqual(unsetNames(fakeSource('fixture-ui', '1.0.0', { 'index.js': 'export {}' })), []);
  const whole = fakeSource('fixture-ui', '1.0.0', {
    'a.css': ':root { --k-fg: red; } .a { color: var(--k-fg); }',
  });
  assert.deepEqual(unsetNames(whole), []);
});

test('themeSheet: the declared sheet of another package that sets a name the source leaves unset', () => {
  const others = [pack('theme-pack', ':root { --k-fg: red; }')];
  assert.deepEqual(themeSheet(reader(), others), ['theme-pack/index.css']);
});

test('themeSheet: a name the source reads with a fallback is no reason to take a sheet', () => {
  const others = [pack('theme-pack', ':root { --k-bg: white; }')];
  assert.deepEqual(themeSheet(reader(), others), []);
});

test('themeSheet: a package with no declared entry, or whose declared sheet sets none of the names, is none', () => {
  const undeclared = fakeSource('loose-pack', '1.0.0', {
    'package.json': JSON.stringify({}),
    'css/x.css': ':root { --k-fg: red; }',
  });
  assert.deepEqual(themeSheet(reader(), [undeclared]), []);
  assert.deepEqual(themeSheet(reader(), [pack('other-pack', ':root { --k-zzz: 1; }')]), []);
});

test('themeSheet: of two candidates the one that sets more of the unset names; equal covers give none', () => {
  const source = fakeSource('fixture-ui', '1.0.0', {
    'a.css': '.a { color: var(--k-fg); background: var(--k-bg); margin: var(--k-gap); }',
  });
  const one = pack('one-pack', ':root { --k-fg: red; }');
  const two = pack('two-pack', ':root { --k-fg: red; --k-bg: white; }');
  assert.deepEqual(themeSheet(source, [one, two]), ['two-pack/index.css']);
  assert.deepEqual(themeSheet(source, [two, one]), ['two-pack/index.css']);
  const twin = pack('twin-pack', ':root { --k-gap: 1px; --k-bg: white; }');
  assert.deepEqual(themeSheet(source, [two, twin]), []);
});

test('themeSheet: a source with nothing unset, or that ships no sheet, takes none whatever the others', () => {
  const others = [pack('theme-pack', ':root { --k-fg: red; --k-bg: white; }')];
  assert.deepEqual(themeSheet(fakeSource('fixture-ui', '1.0.0', { 'index.js': '' }), others), []);
  const whole = fakeSource('fixture-ui', '1.0.0', {
    'a.css': ':root { --k-fg: red; } .a { color: var(--k-fg); }',
  });
  assert.deepEqual(themeSheet(whole, others), []);
});

test('themeSheet: a name in a calc() that another package sets in a rule with several selectors', () => {
  const source = fakeSource('fixture-ui', '1.0.0', {
    'a.css': '.a { margin: calc(var(--k-gap) * 2); }',
  });
  const others = [pack('theme-pack', '.x, .y:focus {\n  --k-gap: 4px;\n}')];
  assert.deepEqual(themeSheet(source, others), ['theme-pack/index.css']);
});
