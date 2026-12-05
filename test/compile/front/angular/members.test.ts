// A class of a compiled package read as text: where a class body ends, whatever a comment or a
// regex literal holds, when a field's first value is a literal, and which of its module's
// functions throw.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  balancedAt,
  initialOf,
  throwersOf,
} from '../../../../src/compile/domain/front/angular/members.ts';

/** A body as `lines`, and the text it stands in: the body, then a class after it. */
function body(lines: string[]): { text: string; whole: string } {
  const whole = lines.join('\n');
  return { text: `${whole}\nclass After {}\n`, whole };
}

test('a quote or a brace in a comment does not end a class body', () => {
  const { text, whole } = body([
    '{',
    "  // the element's tag",
    '  first = 1;',
    "  /* it's closed here: } */",
    '  second = 2;',
    '}',
  ]);
  assert.equal(balancedAt(text, 0), whole);
});

test('a quote or a brace in a regex literal does not end a class body', () => {
  const { text, whole } = body([
    '{',
    '  strip(text) {',
    "    return text.replace(/'/g, '').replace(/[}]/g, '');",
    '  }',
    '  after = 1;',
    '}',
  ]);
  assert.equal(balancedAt(text, 0), whole);
});

test('a division, and a string that holds a comment mark, a quote or a brace, are read as they are', () => {
  const { text, whole } = body([
    '{',
    '  half() {',
    '    return (this.width + this.gap) / 2 / this.scale;',
    '  }',
    "  link = 'http://x.test/a';",
    '  brace = "}";',
    '  quote = "it\'s";',
    '  ratio = this.width / this.height;',
    '}',
  ]);
  assert.equal(balancedAt(text, 0), whole);
});

test('a first value whose backslash escapes its closing quote is no literal', () => {
  // `'a\'` holds no closed string: the quote after the backslash is part of the text.
  const lines = ["  label = 'a\\';", '  title = "b\\";'].join('\n');
  assert.equal(initialOf(lines, 'label', new Map()), null);
  assert.equal(initialOf(lines, 'title', new Map()), null);
});

test('a first value with an escape inside its quotes is a literal, kept as written', () => {
  const lines = ["  dot = '\\u00b7';", '  plain = "x";'].join('\n');
  assert.equal(initialOf(lines, 'dot', new Map()), "'\\u00b7'");
  assert.equal(initialOf(lines, 'plain', new Map()), '"x"');
});

test("a module's functions that throw: one that holds a throw, and one that calls it, however far", () => {
  const text = [
    'function fail() {',
    '  throw Error("wd-range: give it a thumb.");',
    '}',
    'function check(thumb) {',
    '  if (!thumb) {',
    '    fail();',
    '  }',
    '}',
    'function checkAll(thumbs) {',
    '  thumbs.forEach((thumb) => check(thumb));',
    '}',
    'function count(thumbs) {',
    '  return thumbs.length;',
    '}',
    'function warn(range) {',
    '  range.fail();',
    '}',
    '',
  ].join('\n');
  // A method of the same name on another object is no call of the function.
  assert.deepEqual(throwersOf(text), ['fail', 'check', 'checkAll']);
});
