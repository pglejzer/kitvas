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

// Failed while only some tags of SVG were known: on any other, `viewBox` was written `viewbox`.
test('an attribute of SVG has the name React gives it on every tag', () => {
  const view = viewOf('Arrow', 'marker', [
    attribute('viewBox', prop('look')),
    attribute('refX', prop('look')),
    attribute('stroke-width', prop('hint')),
  ]);
  for (const name of ['viewBox', 'refX', 'strokeWidth'])
    assert.match(view, new RegExp(`attrs\\(\\{[^}]*\\b${name}: `), view);
});

// Failed while `strokeWidth` was written `strokewidth`: React refused it with an error, where the
// package's page only ignores it.
test("a name of SVG written without its dash, which a page ignores, is left out; the dashed one and a name that is SVG's own stay", () => {
  const shape = component('Star', {
    template: [
      element('svg', 'wd-star', [], {
        attributes: { strokeWidth: '9', 'stroke-linecap': 'round', viewBox: '0 0 8 8' },
        bound: [attribute('fillRule', { kind: 'literal', value: 'evenodd' })],
      }),
    ],
  });
  const compiled = describeIr(irOf([shape]), noValues);
  const view = compiled.files.find((file) => file.path === 'components/Star.tsx')?.text ?? '';
  assert.match(view, /attrs\(\{ strokeLinecap: "round", viewBox: "0 0 8 8" \}\)/, view);
  assert.doesNotMatch(view, /strokewidth|fillrule/i, view);
});

// Failed while an element of SVG kept the capitals of any name: React refuses one it does not know.
test('the mark of a directive is in lower case, on an element of SVG too', () => {
  const view = viewOf('Drawing', 'defs', [attribute('wdMarks', prop('look'))]);
  assert.match(view, /attrs\(\{[^}]*\bwdmarks: /, view);
});
