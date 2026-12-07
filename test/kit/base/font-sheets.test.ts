import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fontSheets } from '../../../src/kit/domain/base/font-sheets.ts';

const face = (family: string, weight: string, style = 'normal', subset = 'latin'): string => `
/* ${family}-${subset}-${weight}-${style} */
@font-face {
  font-family: '${family}';
  font-style: ${style};
  font-display: swap;
  font-weight: ${weight};
  src: url(./files/${subset}-${weight}.woff2) format('woff2');
  unicode-range: U+0000-00FF,U+0131;
}
`;

const SHEETS = [
  { path: 'faces/400-italic.css', text: face('Inter', '400', 'italic') },
  { path: 'faces/400.css', text: face('Inter', '400') + face('Inter', '400', 'normal', 'ext') },
  { path: 'faces/500.css', text: face('Inter', '500') },
  { path: 'faces/700.css', text: face('Inter', '700') },
  { path: 'faces/index.css', text: face('Inter', '400') + face('Inter', '400', 'normal', 'ext') },
  { path: 'faces/latin-400.css', text: face('Inter', '400') },
  { path: 'faces/other.css', text: face('Other', '400') },
  { path: 'faces/empty.css', text: '/* nothing */' },
];

test('each weight the theme names gets the upright sheet of the family with the most faces, the first by path of equals', () => {
  assert.deepEqual(fontSheets(['Inter'], [400, 500], SHEETS), ['faces/400.css', 'faces/500.css']);
});

test('a theme that names no weight takes the regular weight', () => {
  assert.deepEqual(fontSheets(['Inter'], [], SHEETS), ['faces/400.css']);
});

test('a range of weights takes each weight in it, and a sheet that loads several is named once', () => {
  const variable = [{ path: 'v/index.css', text: face('Inter', '100 900') }];
  assert.deepEqual(fontSheets(['inter'], [400, 500, 950], variable), ['v/index.css']);
});

test('a family no sheet loads, or a sheet that holds more than font faces, loads nothing', () => {
  const mixed = { path: 'm.css', text: `${face('Inter', '400')}.inter { font-family: Inter; }` };
  assert.deepEqual(fontSheets(['Sans'], [400], SHEETS), []);
  assert.deepEqual(fontSheets(['Inter'], [400], [mixed]), []);
});
