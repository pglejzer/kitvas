// One module of a package's script read for what it declares at its top, what it takes from other
// modules and what it offers them.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readModule } from '../../../../../src/compile/domain/front/angular/carry/module.ts';

const MODULE = [
  "import * as i0 from '@tiny/core';",
  "import { a as b, c } from './chunk.mjs';",
  "import d from 'x';",
  "export * from './more.mjs';",
  "export { e as f } from './other.mjs';",
  'const g = 1, h = g + 1;',
  'let { i } = j;',
  'function k() {}',
  'export class L {}',
  'export { g as G };',
  '',
].join('\n');

test('what a module takes: all of one, a name under another, a default', () => {
  const read = readModule(MODULE);
  assert.deepEqual(Object.fromEntries(read.imports), {
    i0: { from: '@tiny/core', name: '*' },
    b: { from: './chunk.mjs', name: 'a' },
    c: { from: './chunk.mjs', name: 'c' },
    d: { from: 'x', name: 'default' },
  });
});

test('what a module offers: its own names, names of another module, all of a module', () => {
  const read = readModule(MODULE);
  assert.deepEqual(Object.fromEntries(read.exports), { L: 'L', G: 'g' });
  assert.deepEqual(Object.fromEntries(read.passes), { f: { from: './other.mjs', name: 'e' } });
  assert.deepEqual(read.stars, ['./more.mjs']);
});

test('what a module declares: each name of a list, a function and a class; a destructuring is none', () => {
  const read = readModule(MODULE);
  assert.deepEqual([...read.declared.keys()], ['g', 'h', 'k', 'L']);
  const h = read.declared.get('h');
  assert.deepEqual(h && { kind: h.kind, keyword: h.keyword, text: h.text }, {
    kind: 'value',
    keyword: 'const',
    text: 'g + 1',
  });
  assert.equal(read.declared.get('L')?.kind, 'class');
  assert.equal(read.declared.get('k')?.text, 'function k() {}');
});

test('a `var` that holds a class of its own name is that class; one of another name or none stays a value', () => {
  // Failed while a `var A = class A …` was read as a value: no class of the package was carried.
  const read = readModule(
    [
      'var Pane = class Pane extends Base {',
      '  size = 1;',
      '};',
      'var Other = class Shown {};',
      'var Bare = class {};',
      '',
    ].join('\n'),
  );
  const pane = read.declared.get('Pane');
  assert.equal(pane?.kind, 'class');
  assert.equal(pane?.text, 'class Pane extends Base {\n  size = 1;\n}');
  assert.equal(pane?.code.startsWith('class Pane extends Base {'), true);
  assert.equal(read.declared.get('Other')?.kind, 'value');
  assert.equal(read.declared.get('Bare')?.kind, 'value');
});

test('a `var` the next statement fills by calling a function with it, as an enum is written, holds what that call fills', () => {
  const read = readModule(
    [
      'var Side;',
      '(function (Side) {',
      '  Side[Side["Start"] = 1] = "Start";',
      '})(Side || (Side = {}));',
      'var Lone;',
      '',
    ].join('\n'),
  );
  const side = read.declared.get('Side');
  assert.equal(side?.kind, 'value');
  const filled: unknown = new Function(`return ${side?.text ?? ''};`)();
  assert.deepEqual(filled, { 1: 'Start', Start: 1 });
  assert.equal(read.declared.get('Lone')?.text, '');
});
