// The Angular front end's reading of an expression: what an optional inject folds to (rules 1 and
// 7), and when a binding of a class or an attribute changes the look (rule 11: the component's own
// sheets, the package's shared ones and another component's that styles its host can see it; any
// other component's sheet never).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { named, opened } from '../../helpers/tiny-ir.ts';

test('an optional inject is null and folds', () => {
  // A field set to an optional inject, and a field the constructor sets from a local that is one.
  const item = named('TinyGroupItem');
  const bound = item.host.bound.map(({ name, value }) => ({ name, value }));
  assert.deepEqual(item.open, []);
  assert.deepEqual(bound, [
    { name: 'tiny-group-item-inert', value: { kind: 'literal', value: false } },
    { name: 'tiny-group-item-grouped', value: { kind: 'literal', value: false } },
  ]);
});

test('an animation-only class is not look and a class that sets a colour is', () => {
  const bar = opened(named('TinyBar'));
  assert.deepEqual(bar, [
    { name: '_isMoving', readBy: 'class', look: false },
    { name: '_isWarn', readBy: 'class', look: true },
  ]);
});

test('an id no selector names is not look and one a selector names is', () => {
  const input = opened(named('TinyInput'));
  const tag = opened(named('TinyTag'));
  assert.deepEqual(input, [{ name: '_uniqueId', readBy: 'property', look: false }]);
  assert.deepEqual(tag, [{ name: '_dotId', readBy: 'property', look: true }]);
});

test("a class only another component's sheet styles is not this one's look", () => {
  // `tiny-quiet` is styled by TinySpinner's sheet only; `tiny-focus-ring` by the shared sheet.
  const button = opened(named('TinyButton'));
  const spinner = opened(named('TinySpinner'));
  assert.deepEqual(button, [
    { name: '_quiet', readBy: 'class', look: false },
    { name: '_ringed', readBy: 'class', look: true },
  ]);
  assert.deepEqual(spinner, [{ name: '_quiet', readBy: 'class', look: true }]);
});

test("a getter's bare names are no members of the class", () => {
  // `_arc` reads `Math`, `_inset` a constant of the module: each stays one open member by its own name.
  const dial = opened(named('TinyDial'));
  assert.deepEqual(dial.map(({ name }) => name).sort(), ['_arc', '_inset']);
});

test('a bound SVG attribute stays look', () => {
  const icon = opened(named('TinyIcon'));
  assert.deepEqual(icon, [{ name: '_path', readBy: 'attribute', look: true }]);
});
