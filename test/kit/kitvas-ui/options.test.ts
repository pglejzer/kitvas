import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchOptions } from '../../../kits/kitvas-ui/tsx/shared/options/options.ts';

const options = [
  { value: 'a', label: 'Zürich', detail: 'Switzerland' },
  { value: 'b', label: 'Lisbon', detail: 'Portugal' },
  { value: 'c', label: 'Kraków' },
];

const values = (query: string) => matchOptions(options, query).map((option) => option.value);

test('an empty query keeps every option', () => {
  assert.deepEqual(values(''), ['a', 'b', 'c']);
  assert.deepEqual(values('  '), ['a', 'b', 'c']);
});

test('ignores case', () => {
  assert.deepEqual(values('LISB'), ['b']);
});

test('ignores accents in the query and in the label', () => {
  assert.deepEqual(values('zurich'), ['a']);
  assert.deepEqual(values('Kraków'), ['c']);
  assert.deepEqual(values('krakow'), ['c']);
});

test('looks in the detail too', () => {
  assert.deepEqual(values('portug'), ['b']);
});

test('no match gives an empty list', () => {
  assert.deepEqual(values('xyz'), []);
});
