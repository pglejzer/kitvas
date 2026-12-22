import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  type GlyphCommand,
  letterFileName,
  lettersOf,
  lettersSvg,
  licenceName,
  type SetGlyph,
  type SetName,
} from '../../../src/drafts/domain/letters.ts';

const STROKE: GlyphCommand[] = [
  { command: 'moveTo', args: [0, 0] },
  { command: 'lineTo', args: [400, 700] },
  { command: 'closePath', args: [] },
];

const glyph = (char: string, given: Partial<SetGlyph> = {}): SetGlyph => ({
  char,
  advance: 500,
  xOffset: 0,
  yOffset: 0,
  path: STROKE,
  ...given,
});

// 1000 units above the baseline and 250 under it: one unit is 0.075 of the box.
const set = (glyphs: SetGlyph[]): SetName => ({
  family: 'Acme Sans',
  weight: 700,
  licenceText: null,
  ascent: 1000,
  descent: -250,
  capHeight: 700,
  xHeight: 500,
  glyphs,
});

test('a name stands in a box 100 high, y down, on the baseline 75', () => {
  assert.deepEqual(lettersOf('A', set([glyph('A')])), {
    text: 'A',
    font: 'Acme Sans',
    weight: 700,
    licence: null,
    height: 100,
    baseline: 75,
    capHeight: 52.5,
    xHeight: 37.5,
    width: 37.5,
    letters: [{ char: 'A', x: 0, width: 37.5, d: 'M0 75L30 22.5Z' }],
  });
});

test('a deep font is made smaller, so its lowest point stays in the box', () => {
  const deep = { ...set([glyph('A')]), descent: -500 };
  assert.equal(lettersOf('A', deep).capHeight, 35);
});

test('the kerning of a pair moves the next letter', () => {
  const { letters } = lettersOf('AV', set([glyph('A', { advance: 480 }), glyph('V')]));
  assert.deepEqual(letters[1], { char: 'V', x: 36, width: 37.5, d: 'M36 75L66 22.5Z' });
});

test('an offset moves the drawing, not the next letter', () => {
  const moved = glyph('A', { xOffset: 20, yOffset: 100 });
  const { letters } = lettersOf('AV', set([moved, glyph('V')]));
  assert.equal(letters[0]?.d, 'M1.5 67.5L31.5 15Z');
  assert.equal(letters[1]?.x, 37.5);
});

test('a space takes its room and is no letter', () => {
  const space = glyph(' ', { advance: 250, path: [] });
  const name = lettersOf('A V', set([glyph('A'), space, glyph('V')]));
  assert.deepEqual(
    name.letters.map(({ char, x }) => ({ char, x })),
    [
      { char: 'A', x: 0 },
      { char: 'V', x: 56.25 },
    ],
  );
  assert.equal(name.width, 93.75);
});

test('every number has at most two decimals', () => {
  const curve: GlyphCommand[] = [
    { command: 'moveTo', args: [1, 7] },
    { command: 'quadraticCurveTo', args: [33, 111, 77, 131] },
    { command: 'bezierCurveTo', args: [13, 17, 19, 23, 29, 31] },
    { command: 'closePath', args: [] },
  ];
  const [letter] = lettersOf('a', set([glyph('a', { advance: 333, path: curve })])).letters;
  assert.match(letter?.d ?? '', /^M[\d. ]+Q[\d. ]+C[\d. ]+Z$/);
  assert.doesNotMatch(JSON.stringify(letter), /\.\d{3}/);
});

test('the picture draws one black path a letter', () => {
  assert.equal(
    lettersSvg(lettersOf('AV', set([glyph('A'), glyph('V')]))),
    [
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 75 100" fill="#000">',
      '  <path d="M0 75L30 22.5Z"/>',
      '  <path d="M37.5 75L67.5 22.5Z"/>',
      '</svg>',
      '',
    ].join('\n'),
  );
});

test('the files are named by the font and its weight', () => {
  assert.equal(letterFileName(lettersOf('A', set([glyph('A')]))), 'acme-sans-700');
});

test('an open licence gets its name, any other text none', () => {
  assert.equal(
    licenceName('This Font Software is licensed under the SIL Open Font License, Version 1.1.'),
    'SIL Open Font License',
  );
  assert.equal(licenceName('https://scripts.sil.org/OFL'), 'SIL Open Font License');
  assert.equal(licenceName('Licensed under the Apache License, Version 2.0'), 'Apache 2.0');
  assert.equal(licenceName('http://www.apache.org/licenses/LICENSE-2.0'), 'Apache 2.0');
  assert.equal(licenceName('Ubuntu Font Licence 1.0'), 'Ubuntu Font Licence');
  assert.equal(licenceName('Released under the MIT License'), 'MIT');
  assert.equal(licenceName('https://creativecommons.org/publicdomain/zero/1.0/'), 'CC0');
  assert.equal(licenceName('You may use this font on one computer. Permitted uses: print.'), null);
  assert.equal(licenceName(null), null);
});
