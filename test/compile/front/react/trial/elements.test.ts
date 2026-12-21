// The reading of an example's JSX: where a tag ends, and the elements that stand side by side.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  elementsOf,
  tagEnd,
} from '../../../../../src/compile/domain/front/react/trial/elements.ts';

test('tagEnd: a tag ends at its own >, not at one in a braced or a quoted value', () => {
  const arrow = '<Row onPick={() => <b>x</b>}>';
  assert.equal(tagEnd(`${arrow}Row</Row>`, 0), arrow.length);
  const quoted = '<Note text="a > b" />';
  assert.equal(tagEnd(`<div>${quoted}</div>`, 5), 5 + quoted.length);
});

test('elementsOf: the elements side by side, each with what it holds; words and expressions are none', () => {
  assert.deepEqual(elementsOf('<Item>Item</Item><Item><Mark /></Item>'), [
    '<Item>Item</Item>',
    '<Item><Mark /></Item>',
  ]);
  assert.deepEqual(elementsOf('<span /><Row onPick={() => <b>x</b>}>Row</Row>'), [
    '<span />',
    '<Row onPick={() => <b>x</b>}>Row</Row>',
  ]);
  assert.deepEqual(elementsOf('Menu'), []);
  assert.deepEqual(elementsOf('{() => <b>x</b>}'), []);
});
