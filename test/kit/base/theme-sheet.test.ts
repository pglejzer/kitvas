import assert from 'node:assert/strict';
import { test } from 'node:test';
import { splitTop, themeProperties } from '../../../src/kit/domain/base/theme-sheet.ts';

test('a sheet of one root rule that sets custom properties is a theme sheet', () => {
  const css = `
    /* The light theme. */
    html {
      --acme-primary: #0b57d0;
      --acme-gap: 8px;
      --acme-font: Inter, "Helvetica Neue", sans-serif;
    }
  `;
  assert.deepEqual(themeProperties(css), [
    { name: '--acme-primary', value: '#0b57d0' },
    { name: '--acme-gap', value: '8px' },
    { name: '--acme-font', value: 'Inter, "Helvetica Neue", sans-serif' },
  ]);
});

test('the root is html, :root or body, alone or in a list, and a minified sheet reads the same', () => {
  const css = ':root,body{--a-x:1px;--a-y:rgb(0, 0, 0)}html{--a-z:2px}';
  assert.deepEqual(themeProperties(css), [
    { name: '--a-x', value: '1px' },
    { name: '--a-y', value: 'rgb(0, 0, 0)' },
    { name: '--a-z', value: '2px' },
  ]);
});

test('a property set twice keeps its place and its last value', () => {
  assert.deepEqual(themeProperties('html { --a-x: 1px; --a-y: 2px; --a-x: 3px; }'), [
    { name: '--a-x', value: '3px' },
    { name: '--a-y', value: '2px' },
  ]);
});

test('a sheet with any other rule, declaration or at-rule is no theme sheet', () => {
  const sheets = [
    '.acme-button { --a-x: 1px; }',
    'html { --a-x: 1px; } .acme-button { --a-y: 2px; }',
    'html { --a-x: 1px; color: red; }',
    'html { --a-x: 1px; } @media (min-width: 40em) { html { --a-x: 2px; } }',
    '@import "base.css"; html { --a-x: 1px; }',
    'html, .acme-dark { --a-x: 1px; }',
    'html:hover { --a-x: 1px; }',
    'html { --a-x: 1px;',
    'html { }',
    '/* nothing */',
    '',
  ];
  for (const css of sheets) assert.equal(themeProperties(css), undefined, css);
});

test('splitTop cuts only outside parentheses and quotes, trims, and drops empty parts', () => {
  assert.deepEqual(splitTop('a, rgba(0, 0, 0, .2) , "b, c",, d', /,/), [
    'a',
    'rgba(0, 0, 0, .2)',
    '"b, c"',
    'd',
  ]);
  assert.deepEqual(splitTop('0  1px  rgb(0 0 0 / 5%)', /\s/), ['0', '1px', 'rgb(0 0 0 / 5%)']);
});
