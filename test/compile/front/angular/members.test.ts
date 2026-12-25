// A class of a compiled package read as text: where a class body ends, whatever a comment or a
// regex literal holds, and when a field's first value is a literal.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { balancedAt, initialOf } from '../../../../src/compile/domain/front/angular/members.ts';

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

// Failed while only a signal written on one line was read: the copy's input started at nothing.
test('a signal whose options stand on lines of their own starts at its first argument', () => {
  const lines = [
    '  side = input("end", {',
    '    alias: "wdSide"',
    '  });',
    '  open = model(false, ...(ngDevMode ? [{',
    '    debugName: "open"',
    '  }] : []));',
    '  step = input(stepOf(1), {',
    '    alias: "wdStep"',
    '  });',
  ].join('\n');
  assert.equal(initialOf(lines, 'side', new Map()), '"end"');
  assert.equal(initialOf(lines, 'open', new Map()), 'false');
  assert.equal(initialOf(lines, 'step', new Map()), null);
});
