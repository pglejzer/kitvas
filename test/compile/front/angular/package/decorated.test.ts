// A class with decorated fields, which a build writes inside a function called at once, read as one
// declared at its module's top: what it declares and inherits, and its code carried into the copy,
// two of one module with the same names in their functions among them. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { angularPackage } from '../../../../../src/compile/domain/front/angular/front.ts';
import { readPackage } from '../../../../../src/compile/domain/front/angular/read-package.ts';
import {
  componentIn,
  declaration,
  drawn,
  modulesOf,
  packageOf,
} from '../../../helpers/inline-package.ts';
import { parser } from '../../../helpers/tiny-ir.ts';

/** `own`, the declaration of the class `name`, as a build writes one whose field `size` is decorated. */
const wrapped = (name: string, base: string | null, own: string): string =>
  [
    `let ${name} = (() => {`,
    ...(base === null ? [] : [`  let _classSuper = ${base};`]),
    '  let _size_decorators;',
    '  let _size_initializers = [];',
    '  let _size_extraInitializers = [];',
    `  return ${own.replace(/\n/g, () => '\n  ')};`,
    '})();',
  ].join('\n');

/** The members of such a class: the block that runs the decorators, its field and a method. */
const MEMBERS = [
  'static {',
  '  _size_decorators = [sized()];',
  '  decorate(_size_decorators, { name: "size" }, _size_initializers, _size_extraInitializers);',
  '}',
  'size = initialized(this, _size_initializers, "small");',
  '_mark() {',
  '  const size = this.size;',
  "  return size + '!';",
  '}',
];

const part = (head: string, selector: string): string =>
  declaration(
    head,
    'Component',
    [...drawn(selector, `<b class="${selector}-in">{{ _mark() }}</b>`), 'inputs: { size: "size" }'],
    MEMBERS,
  );

const LAMPS = packageOf(
  'wd-lamps',
  [
    "import * as i0 from '@tiny/core';",
    "import { decorate, initialized } from 'tiny-fields';",
    'function sized() {',
    '  return () => undefined;',
    '}',
    declaration(
      'class TinyGlow',
      'Directive',
      ['selector: "[wdGlow]"', 'inputs: { glow: "glow" }'],
      ['glow = 2;'],
    ),
    wrapped('TinyLamp', 'TinyGlow', part('class TinyLamp extends _classSuper', 'wd-lamp')),
    wrapped('TinyShade', null, part('class TinyShade', 'wd-shade')),
  ],
  ['TinyGlow', 'TinyLamp', 'TinyShade'],
);

test('a class with decorated fields has what the class it extends declares', () => {
  const lamp = readPackage(LAMPS, []).declared.find((one) => one.className === 'TinyLamp');
  // Failed while the class extended the name its function gave its base: it inherited nothing.
  assert.deepEqual(
    lamp?.inputs.map(({ name, kind }) => ({ name, kind })),
    [
      { name: 'glow', kind: 'number' },
      { name: 'size', kind: 'unknown' },
    ],
  );
});

test('the code of each class with decorated fields is carried, with what its function declared under names of its own', () => {
  const source = { source: LAMPS, bases: [modulesOf('tiny-fields', {})] };
  const ir = angularPackage.ir(source, parser);
  // Failed while such a class was read as a value: neither copy carried a member.
  for (const name of ['TinyLamp', 'TinyShade'])
    assert.deepEqual(componentIn(ir, name).carried?.members, ['_mark']);
  const text = ir.carried?.find((file) => file.path.endsWith('/wd-lamps.js'))?.text ?? '';
  assert.match(text, /^class TinyLamp extends TinyGlow \{$/m);
  assert.match(text, /^class TinyShade \{$/m);
  for (const name of ['TinyLamp', 'TinyShade']) {
    assert.match(text, new RegExp(`^let _size_decorators_${name};$`, 'm'));
    assert.match(text, new RegExp(`^let _size_initializers_${name} = `, 'm'));
    assert.match(text, new RegExp(`initialized\\(this, _size_initializers_${name}, "small"\\)`));
  }
  assert.doesNotMatch(text, /_classSuper|\$absent;$/m);
});
