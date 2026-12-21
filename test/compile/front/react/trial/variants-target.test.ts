// The element a component looks for by a selector: one a selector matches, holding the word
// `Target`. A selector with a combinator, a pseudo class or a list is not covered.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { elementFor } from '../../../../../src/compile/domain/front/react/trial/variants.ts';

test('elementFor: a tag, an id, a class and an attribute, each written as the selector says', () => {
  assert.equal(elementFor('button'), '<button>Target</button>');
  assert.equal(elementFor('#x'), '<span id="x">Target</span>');
  // JSX: a class is `className`, as React logs an error for `class`.
  assert.equal(elementFor('.k'), '<span className="k">Target</span>');
  assert.equal(elementFor('[data-on]'), '<span data-on>Target</span>');
  assert.equal(elementFor('[data-t="t-a"]'), '<span data-t="t-a">Target</span>');
});

test('elementFor: a compound selector is one element holding all of it', () => {
  assert.equal(elementFor('#x.y'), '<span id="x" className="y">Target</span>');
  assert.equal(elementFor('.a.b'), '<span className="a b">Target</span>');
  assert.equal(
    elementFor('div.card[role="menu"]'),
    '<div className="card" role="menu">Target</div>',
  );
});

test('elementFor: a combinator, a list or a pseudo class gives none', () => {
  for (const selector of ['ul li', '.a > .b', '.a + .b', '.a ~ .b', 'a, b', '#x:hover', '']) {
    assert.equal(elementFor(selector), null, selector);
  }
});
