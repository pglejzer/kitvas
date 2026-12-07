// An attribute the template binds by name reaches the element under the name React spells it: `class`
// is `className` and `for` is `htmlFor`, any other name stays as it is. Before the fix a bound `class`
// was written as `class`, which React refuses. The components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import {
  attribute,
  component,
  componentOf,
  element,
  input,
  irOf,
  noValues,
  prop,
} from '../../fixtures/ir.ts';

function viewOf(name: string, tag: string, bound: ReturnType<typeof attribute>[]): string {
  const shape = component(name, {
    host: { tags: ['div'], classes: ['wd-shape'] },
    props: [input('look', 'string', "'a'"), input('hint', 'string', "'b'")],
    template: [element(tag, 'wd-inner', [], { bound })],
  });
  const compiled = describeIr(irOf([shape]), noValues);
  componentOf(compiled, name);
  return compiled.files.find((file) => file.path === `components/${name}.tsx`)?.text ?? '';
}

test('a bound class is written as className', () => {
  const view = viewOf('Closer', 'button', [attribute('class', prop('look'))]);
  assert.match(view, /attrs\(\{[^}]*\bclassName: /, view);
  assert.doesNotMatch(view, /attrs\(\{[^}]*\bclass: /, view);
});

test('a bound for is written as htmlFor and a plain name keeps its name', () => {
  const view = viewOf('Caption', 'label', [
    attribute('for', prop('look')),
    attribute('aria-label', prop('hint')),
  ]);
  assert.match(view, /attrs\(\{[^}]*\bhtmlFor: /, view);
  assert.match(view, /attrs\(\{[^}]*"aria-label": /, view);
});
