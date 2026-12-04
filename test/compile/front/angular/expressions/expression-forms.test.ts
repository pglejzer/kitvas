// Three expression forms the front end reads: a keyed read whose key is an expression, a call of
// a pure member of `Math` over inputs, and a handler of two statements. Each is a form of the IR and
// leaves nothing open; a `Math` member that changes (`random`) stays open, and a call of `Math` on
// known numbers still folds to its value. The package and the classes are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrBinding, IrExpr } from '../../../../../src/compile/domain/ir.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../../helpers/inline-package.ts';
import { opened } from '../../../helpers/tiny-ir.ts';

const FORMS = packageOf(
  'wd-forms',
  [
    declaration(
      'class TinyForm',
      'Component',
      [
        ...drawn(
          'wd-form',
          '<span class="wd-form" [attr.title]="items[key]" [attr.data-pages]="_pages()" [attr.data-fixed]="_fixed()" [attr.data-noise]="_noise()" (click)="_toggle($event); $event.preventDefault()"></span>',
          '.wd-form { display: block; }',
        ),
        'inputs: { items: "items", key: "key", total: "total", size: "size" }',
      ],
      [
        'items = null;',
        'key = "a";',
        'total = 7;',
        'size = 2;',
        '_pages() {',
        '  return Math.ceil(this.total / this.size);',
        '}',
        '_fixed() {',
        '  return Math.ceil(7 / 2);',
        '}',
        '_noise() {',
        '  return Math.random() * this.size;',
        '}',
        '_toggle(event) {',
        '  event.stopPropagation();',
        '}',
      ],
    ),
  ],
  ['TinyForm'],
);

const prop = (name: string): IrExpr => ({ kind: 'read', from: 'prop', name });

/** The binding of the form's element that sets the attribute `name`. */
function bindingOf(name: string): IrBinding {
  const [span] = componentIn(irOfPackage(FORMS), 'TinyForm').template;
  assert.ok(span?.kind === 'element', 'the form draws an element');
  const found = span.bound.find((one) => one.target === 'attribute' && one.name === name);
  assert.ok(found, `${name} is bound`);
  return found;
}

test('a keyed read whose key is an input is an index of its two sides', () => {
  assert.deepEqual(bindingOf('title').value, {
    kind: 'index',
    object: prop('items'),
    key: prop('key'),
  });
});

test('a call of a pure Math member over inputs is a math call, and over known numbers its value', () => {
  assert.deepEqual(bindingOf('data-pages').value, {
    kind: 'math',
    member: 'ceil',
    args: [{ kind: 'binary', op: '/', left: prop('total'), right: prop('size') }],
  });
  assert.deepEqual(bindingOf('data-fixed').value, { kind: 'literal', value: 4 });
});

test('a handler of two statements is a sequence of them, and only what changes stays open', () => {
  const form = componentIn(irOfPackage(FORMS), 'TinyForm');
  const [span] = form.template;
  assert.ok(span?.kind === 'element', 'the form draws an element');
  assert.deepEqual(span.listeners[0]?.handler, {
    kind: 'sequence',
    steps: [
      {
        kind: 'call',
        callee: { kind: 'read', from: 'open', name: '_toggle' },
        args: [{ kind: 'read', from: 'local', name: '$event' }],
      },
      {
        kind: 'call',
        callee: {
          kind: 'member',
          object: { kind: 'read', from: 'local', name: '$event' },
          name: 'preventDefault',
        },
        args: [],
      },
    ],
  });
  // `Math.random()` gives another value on each call: `_noise` is open; the rest read as forms.
  assert.deepEqual(
    opened(form)
      .map(({ name }) => name)
      .sort(),
    ['_noise', '_toggle'],
  );
});
