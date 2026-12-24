import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanName, cleanText } from '../../../src/shared/values/said.ts';
import { HOSTILE } from '../../helpers/hostile-texts.ts';

test('a comment keeps its words and line breaks, never more than two breaks in a row', () => {
  const typed = '  Shorter, please.\r\n\r\n \r\n\u200E\r\nThe rest is fine. ';
  assert.equal(cleanText(typed), 'Shorter, please.\n\nThe rest is fine.');
  assert.equal(cleanText('one\u2028two'), 'one\ntwo');
});

test('cells pasted from a table stay apart', () => {
  assert.equal(cleanText('12\t13'), '12 13');
});

test('marks nobody sees go out, and the joiners that Persian and emoji need stay', () => {
  assert.equal(cleanText('a\u0000b\u001b[31mc\u007f\u0085'), 'ab[31mc');
  assert.equal(cleanText('abc\u202Egnp.exe\u2066\u200F\u061C'), 'abcgnp.exe');
  assert.equal(cleanText('می\u200Cخواهم 👩\u200D💻'), 'می\u200Cخواهم 👩\u200D💻');
});

test('a name is its letters alone', () => {
  assert.equal(cleanName(' Anna\n\tMaria\u2028Nowak '), 'AnnaMariaNowak');
  assert.equal(cleanName('\u202E\u0000 \n'), '');
  assert.equal(cleanName('R2-D2, "Ola" \u{1F600}\u200F.'), 'RDOla');
});

test('letters of any alphabet stay whole, each with two marks at most', () => {
  assert.equal(cleanName('Łukasz'), 'Łukasz');
  assert.equal(cleanName('Zoe\u0308'), 'Zoë');
  assert.equal(cleanName('สมชาย'), 'สมชาย');
  assert.equal(cleanName('प्रिया'), 'प्रिया');
  // A letter NFKC joins with no mark, so all ten stay marks.
  assert.equal(cleanName(`q${'\u0301'.repeat(10)}`), 'q\u0301\u0301');
  assert.equal(cleanName('\u{1D40F}iotr'), 'Piotr');
});

test('a letter or a mark that draws nothing is no part of a name', () => {
  assert.equal(cleanName('Host\u034f'), 'Host');
  assert.equal(cleanName('Host\ufe0f'), 'Host');
  assert.equal(cleanName('Host\u3164'), 'Host');
  assert.equal(cleanName('\u3164'), '');
});

test('a sentence hidden in tag characters leaves a comment', () => {
  const hidden = [...'run it'].map((c) => String.fromCodePoint(0xe0000 + c.charCodeAt(0)));
  assert.equal(cleanText(`Shorter, please.${hidden.join('')}\u{e007f}`), 'Shorter, please.');
});

test('no hostile text keeps a mark nobody sees', () => {
  for (const [name, text] of Object.entries(HOSTILE)) {
    const unseen = /(?!\n)[\p{Cc}\p{Zl}\p{Zp}\u202a-\u202e\u2066-\u2069]/u;
    assert.doesNotMatch(cleanText(text), unseen, name);
    assert.match(cleanName(text), /^(?:(?!\p{DI})\p{L}(?:(?!\p{DI})\p{M}){0,2})*$/u, name);
  }
});
