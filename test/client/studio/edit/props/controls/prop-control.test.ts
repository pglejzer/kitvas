// The control a component prop gets in Properties (plan 18f, task 2; spec S4.6 item 3).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  controlOf,
  MAX_CHIPS,
  type WrittenProp,
} from '../../../../../../client/studio/edit/props/controls/prop-control.ts';

const literal = (name: string, value: string): WrittenProp => ({
  name,
  kind: 'literal',
  value: { kind: 'string', value },
});

test('an enum is option chips, and a long one a list', () => {
  const values = ['primary', 'secondary', 'ghost'];
  assert.deepEqual(controlOf({ type: 'enum', values }), { kind: 'chips', options: values });
  const long = Array.from({ length: MAX_CHIPS + 1 }, (_, index) => `size-${index}`);
  assert.deepEqual(controlOf({ type: 'enum', values: long }), { kind: 'list', options: long });
  const most = long.slice(0, MAX_CHIPS);
  assert.equal(controlOf({ type: 'enum', values: most }).kind, 'chips');
  // An enum the catalog lists no value of has nothing to pick.
  assert.deepEqual(controlOf({ type: 'enum', values: [] }), { kind: 'static' });
  assert.deepEqual(controlOf({ type: 'enum' }), { kind: 'static' });
});

test('a boolean is a switch, a text or a number a field, anything else a value to read', () => {
  assert.deepEqual(controlOf({ type: 'boolean' }), { kind: 'switch' });
  assert.deepEqual(controlOf({ type: 'string' }), { kind: 'field', type: 'string' });
  assert.deepEqual(controlOf({ type: 'number' }), { kind: 'field', type: 'number' });
  assert.deepEqual(controlOf({ type: 'node' }), { kind: 'static' });
});

test('a union that lists values is offered as them, with a free field for any other value', () => {
  const values = ['xs', 'sm', 'md'];
  assert.deepEqual(controlOf({ type: 'union', values }), {
    kind: 'chips',
    options: values,
    free: true,
  });
  const long = Array.from({ length: MAX_CHIPS + 1 }, (_, index) => `step-${index}`);
  assert.deepEqual(controlOf({ type: 'union', values: long }), {
    kind: 'list',
    options: long,
    free: true,
  });
  // The same whether the tag writes the prop or not.
  const written = literal('size', 'xl');
  assert.deepEqual(controlOf({ type: 'union', values, written }), {
    kind: 'chips',
    options: values,
    free: true,
  });
  // An enum has no free field: its values are all there is.
  assert.deepEqual(controlOf({ type: 'enum', values }), { kind: 'chips', options: values });
});

test('a union with no values stays a value to read, and a union set by code stays locked', () => {
  assert.deepEqual(controlOf({ type: 'union' }), { kind: 'static' });
  assert.deepEqual(controlOf({ type: 'union', values: [] }), { kind: 'static' });
  const written: WrittenProp = { name: 'gap', kind: 'expr', source: ' space * 2 ' };
  assert.deepEqual(controlOf({ type: 'union', values: ['xs', 'sm'], written }), {
    kind: 'code',
    text: 'space * 2',
  });
});

test('an open enum’s control offers its values and Custom…', () => {
  const values = ['sm', 'md', 'lg'];
  assert.deepEqual(controlOf({ type: 'enum', values, open: true }), {
    kind: 'chips',
    options: values,
    free: true,
  });
  const long = Array.from({ length: MAX_CHIPS + 1 }, (_, index) => `step-${index}`);
  assert.deepEqual(controlOf({ type: 'enum', values: long, open: true }), {
    kind: 'list',
    options: long,
    free: true,
  });
  // A closed enum keeps no free field.
  assert.deepEqual(controlOf({ type: 'enum', values, open: false }), {
    kind: 'chips',
    options: values,
  });
});

test('a union with values is shown, not hidden', () => {
  assert.equal(controlOf({ type: 'union', values: ['a', 'b'] }).kind, 'chips');
});

test('an array prop shows its written value as code and no Custom…', () => {
  assert.deepEqual(controlOf({ type: 'array' }), { kind: 'static' });
  // Code the tag writes is shown read-only.
  const written: WrittenProp = { name: 'ranges', kind: 'expr', source: ' ranges ' };
  assert.deepEqual(controlOf({ type: 'array', written }), { kind: 'code', text: 'ranges' });
});

test('a prop the tag sets by code is a locked chip with the expression, whatever its type', () => {
  const source = '  isPro ? "primary" : "ghost" ';
  const written: WrittenProp = { name: 'variant', kind: 'expr', source };
  const values = ['primary', 'ghost'];
  assert.deepEqual(controlOf({ type: 'enum', values, written }), {
    kind: 'code',
    text: 'isPro ? "primary" : "ghost"',
  });
  assert.equal(controlOf({ type: 'boolean', written }).kind, 'code');
  // A literal the tag writes keeps the control of the type.
  const plain = literal('variant', 'ghost');
  assert.equal(controlOf({ type: 'enum', values, written: plain }).kind, 'chips');
});
