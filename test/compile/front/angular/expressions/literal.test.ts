// The reader of a declaration's object literal: its text becomes data and nothing in it runs. Code
// (a name, a member chain, a call, a function) is a marker that keeps its text; a key the reader
// cannot read is left out; text that is no object literal is an empty object.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMarker, readLiteral } from '../../../../../src/compile/domain/front/angular/literal.ts';
import { isRecord } from '../../../../../src/shared/index.ts';

/** A substitution of a backtick string, built in parts so this file holds none. */
const HOLE = ['$', '{b}'].join('');

/** The text a marker stands for. */
function refOf(value: unknown): string {
  assert.ok(isMarker(value), `${JSON.stringify(value)} is a marker`);
  return value.$ref;
}

/** The value at `path` inside read data: a key of an object, an index of an array. */
function at(value: unknown, ...path: (string | number)[]): unknown {
  let here = value;
  for (const step of path) {
    if (Array.isArray(here) && typeof step === 'number') here = here[step];
    else if (isRecord(here) && typeof step === 'string') here = here[step];
    else return undefined;
  }
  return here;
}

test('reading a literal runs none of its code, and its other keys are read', () => {
  const text = [
    '{',
    '  type: TinyCard,',
    '  before: "kept",',
    '  run: (() => { globalThis.kitvasLiteralIife = true; return 1; })(),',
    '  escape: ({}).constructor.constructor("globalThis.kitvasLiteralEscape = true")(),',
    '  after: { selector: "tiny-card", list: [1, 2] }',
    '}',
  ].join('\n');
  const data = readLiteral(text);
  assert.equal('kitvasLiteralIife' in globalThis, false);
  assert.equal('kitvasLiteralEscape' in globalThis, false);
  assert.equal(refOf(data.type), 'TinyCard');
  assert.equal(data.before, 'kept');
  assert.deepEqual(data.after, { selector: 'tiny-card', list: [1, 2] });
  // The code is kept as its text.
  assert.match(refOf(data.run), /kitvasLiteralIife = true/);
  assert.match(refOf(data.escape), /^\(\{\}\)\.constructor\.constructor\(/);
});

test('strings are read with their escapes, a backtick one too', () => {
  const text = [
    '{',
    '  plain: "a\\nb \\"q\\" caf\\u00e9 café",',
    "  single: 'it\\'s',",
    '  tick: `one\\ntwo \\` three`,',
    '  "quoted-key": "x",',
    "  'single-key': 'y'",
    '}',
  ].join('\n');
  assert.deepEqual(readLiteral(text), {
    plain: 'a\nb "q" café café',
    single: "it's",
    tick: 'one\ntwo ` three',
    'quoted-key': 'x',
    'single-key': 'y',
  });
});

test('objects, arrays, numbers and the keywords are data', () => {
  const text = [
    '{',
    '  nested: { inner: [1, -2.5, true, false, null, undefined, { deep: "x" }], empty: {} },',
    '  list: [],',
    '  trailing: [1, 2,],',
    '}',
  ].join('\n');
  assert.deepEqual(readLiteral(text), {
    nested: { inner: [1, -2.5, true, false, null, undefined, { deep: 'x' }], empty: {} },
    list: [],
    trailing: [1, 2],
  });
});

test('names, member chains and calls are markers that keep their text', () => {
  const text = [
    '{',
    '  type: TinyButton,',
    '  changeDetection: i0.ChangeDetectionStrategy.OnPush,',
    '  dependency: i0.forwardRef(() => TinyItem),',
    '  shorthand,',
    `  mixed: \`a${HOLE}c\``,
    '}',
  ].join('\n');
  const data = readLiteral(text);
  assert.equal(refOf(data.type), 'TinyButton');
  assert.equal(refOf(data.changeDetection), 'i0.ChangeDetectionStrategy.OnPush');
  assert.equal(refOf(data.dependency), 'i0.forwardRef(() => TinyItem)');
  assert.equal(refOf(data.shorthand), 'shorthand');
  // A backtick string with a substitution is code, not a string.
  assert.equal(refOf(data.mixed), `\`a${HOLE}c\``);
});

test("an input's transform keeps its text, so its kind can be read", () => {
  const text = [
    '{',
    '  inputs: {',
    '    flag: ["flag", "flag", booleanAttribute],',
    '    size: ["size", "size", (value) => numberAttribute(value, 0)],',
    '    checked: {',
    '      classPropertyName: "checked",',
    '      publicName: "checked",',
    '      isSignal: true,',
    '      isRequired: false,',
    '      transformFunction: (value) => { return booleanAttribute(value); }',
    '    },',
    '    open: {',
    '      publicName: "open",',
    '      transformFunction: function (value) { return booleanAttribute(value, { a: 1, b: 2 }); }',
    '    }',
    '  }',
    '}',
  ].join('\n');
  const data = readLiteral(text);
  assert.equal(at(data, 'inputs', 'flag', 0), 'flag');
  assert.equal(refOf(at(data, 'inputs', 'flag', 2)), 'booleanAttribute');
  assert.equal(refOf(at(data, 'inputs', 'size', 2)), '(value) => numberAttribute(value, 0)');
  assert.equal(at(data, 'inputs', 'checked', 'isSignal'), true);
  assert.equal(at(data, 'inputs', 'checked', 'publicName'), 'checked');
  assert.match(refOf(at(data, 'inputs', 'checked', 'transformFunction')), /booleanAttribute/);
  // The commas of a function's body are its own: the function is one value, and the key after it
  // is still read.
  assert.match(
    refOf(at(data, 'inputs', 'open', 'transformFunction')),
    /booleanAttribute\(value, \{ a: 1, b: 2 \}\); \}$/,
  );
  assert.equal(at(data, 'inputs', 'open', 'publicName'), 'open');
});

test('comments are skipped, and a string that holds a comment mark is kept whole', () => {
  const text = [
    '{',
    '  /* a block note */ first: 1,',
    '  // a line note, with a comma',
    '  second: /* @__PURE__ */ "two", // after the value',
    '  url: "http://x.test/a"',
    '}',
  ].join('\n');
  assert.deepEqual(readLiteral(text), { first: 1, second: 'two', url: 'http://x.test/a' });
});

test('a spread or a key the reader cannot read is left out, the rest is read', () => {
  const text = '{ ...base, [computed]: 1, kept: 2, method() { return 3; }, last: "z" }';
  assert.deepEqual(readLiteral(text), { kept: 2, last: 'z' });
});

test('text that is no readable object literal gives an empty object', () => {
  const garbage = [
    '',
    'not an object',
    '[1, 2]',
    '{ a: 1',
    '{ a: "open }',
    '{ a: [1, 2 }',
    '{ a: (1 }',
    '{ : 1 }',
  ];
  for (const text of garbage) assert.deepEqual(readLiteral(text), {}, text);
});
