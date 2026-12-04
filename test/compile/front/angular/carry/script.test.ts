// A package's script read for its shape: its strings, comments and regular expressions blanked in
// place, its statements and lists parted where the code parts them, and the names a piece reads.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  listed,
  masked,
  namesIn,
  pieces,
} from '../../../../../src/compile/domain/front/angular/carry/script.ts';

/** The texts of the spans of `text`. */
const textsOf = (text: string, spans: { start: number; end: number }[]): string[] =>
  spans.map(({ start, end }) => text.slice(start, end));

test("a string, a comment and a regular expression are blanked in place, a line's end kept", () => {
  const text = 'const a = "x;y"; // b}\nconst r = /}/g;';
  assert.equal(masked(text), `const a = "   "; ${' '.repeat(5)}\nconst r = / /g;`);
});

test("a template's text is blanked and the code it holds stays", () => {
  // Built in parts, so no string of this file holds a substitution.
  const text = ['const t = `a', '$', '{b}c`;'].join('');
  assert.equal(masked(text), 'const t = `   b  `;');
});

test('a template whose code ends it is one piece with what follows it', () => {
  const text = ['class C {\n  static s = `a', '$', '{f()}`;\n  m() {}\n}'].join('');
  const code = masked(text);
  const body = code.indexOf('{') + 1;
  assert.deepEqual(textsOf(text, pieces(code, body, code.lastIndexOf('}'))), [
    ['static s = `a', '$', '{f()}`;'].join(''),
    'm() {}',
  ]);
});

test('a statement ends where the code ends it: an import list and an if with its else stay whole', () => {
  const text = "import { a } from 'x';\nif (a) { b(); } else { c(); }\nd();";
  const code = masked(text);
  assert.deepEqual(textsOf(text, pieces(code, 0, code.length)), [
    "import { a } from 'x';",
    'if (a) { b(); } else { c(); }',
    'd();',
  ]);
});

test('a list parts at its own commas only', () => {
  const text = 'a, f(b, c), [d, e]';
  assert.deepEqual(textsOf(text, listed(text, 0, text.length)), ['a', 'f(b, c)', '[d, e]']);
});

test("the names a piece reads leave out a member's name and a private one", () => {
  assert.deepEqual([...namesIn('this._a + b.c + #d + e?.f')].sort(), ['b', 'e', 'this']);
});

test('a name that is spread is read', () => {
  assert.deepEqual([...namesIn('f({ ...a, ...b.c }, ...d)')].sort(), ['a', 'b', 'd', 'f']);
});
