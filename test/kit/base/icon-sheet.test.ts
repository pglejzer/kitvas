import assert from 'node:assert/strict';
import { test } from 'node:test';
import { iconSheet } from '../../../src/kit/domain/base/icon-sheet.ts';

const LACKING = new Set(['glyph', 'glyph-check', 'glyph-plus']);

/** A sheet that draws each of `names` before an element of its class. */
const glyphs = (...names: string[]): string =>
  [
    '@font-face { font-family: "Glyphs"; src: url(glyphs.woff2); }',
    '.glyph::before { font-family: "Glyphs"; }',
    ...names.map((name) => `.${name}::before {\n  content: "\\F012";\n}`),
  ].join('\n');

test('the sheet that draws the most of the lacking classes is taken, however the rule is written', () => {
  const sheets = [
    { path: 'a/one.css', text: glyphs('glyph-check') },
    { path: 'b/two.css', text: '.glyph-check:before,.glyph-plus:before{color:red;content:"+"}' },
    { path: 'c/other.css', text: glyphs('glyph-star', 'glyph-moon', 'glyph-sun') },
  ];
  assert.equal(iconSheet(LACKING, sheets), 'b/two.css');
});

test('of equals the smaller file is taken, then the first by path', () => {
  const text = glyphs('glyph-check');
  const small = '.glyph-check::before{content:"+"}';
  assert.equal(
    iconSheet(LACKING, [
      { path: 'a/all.css', text },
      { path: 'a/all.min.css', text: small },
    ]),
    'a/all.min.css',
  );
  assert.equal(
    iconSheet(LACKING, [
      { path: 'b/all.css', text },
      { path: 'a/all.css', text },
    ]),
    'a/all.css',
  );
});

test('a rule that draws nothing, or is not for the class alone, gives no sheet', () => {
  const texts = [
    '.glyph-check::before { content: ""; }',
    '.glyph-check::before { content: none; }',
    '.glyph-check::before { align-content: center; }',
    '.glyph-check { content: "x"; }',
    '.menu .glyph-check::before { content: "x"; }',
    '/* .glyph-check::before { content: "x"; } */',
  ];
  for (const text of texts) assert.equal(iconSheet(LACKING, [{ path: 'a.css', text }]), undefined);
});
