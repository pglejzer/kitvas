import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  clampPercent,
  countText,
  easeOut,
  splitPeople,
} from '../../../kits/kitvas-ui/tsx/shared/show/show.ts';

const CREW = [
  'Ada Lind',
  'Bo Marsh',
  'Cy Okoye',
  'Di Park',
  'Ev Roth',
  'Fay Stein',
  'Gus Tran',
].map((name) => ({ name }));

test('the people past the maximum become a rest with their names', () => {
  const { shown, rest } = splitPeople(CREW, 4);
  assert.deepEqual(
    shown.map((person) => person.name),
    ['Ada Lind', 'Bo Marsh', 'Cy Okoye', 'Di Park'],
  );
  assert.equal(rest.length, 3);
  assert.equal(rest[0]?.name, 'Ev Roth');
});

test('people within the maximum have no rest', () => {
  const { shown, rest } = splitPeople(CREW.slice(0, 4), 4);
  assert.equal(shown.length, 4);
  assert.equal(rest.length, 0);
});

test('a position is held between 0 and 100 and rounded', () => {
  assert.equal(clampPercent(-5), 0);
  assert.equal(clampPercent(140), 100);
  assert.equal(clampPercent(37.6), 38);
});

test('the run slows toward its end and covers the whole way', () => {
  assert.equal(easeOut(0), 0);
  assert.equal(easeOut(1), 1);
  assert.ok(easeOut(0.5) > 0.5);
});

test('a count shows whole numbers while it runs to a whole value', () => {
  assert.equal(countText(1234.56, 2400, 'en-US', undefined, '', ''), '1,235');
  assert.equal(countText(2400, 2400, 'en-US', undefined, '', ''), '2,400');
});

test('a count keeps the format of its last value, with prefix and suffix', () => {
  const money = { style: 'currency', currency: 'EUR' } as const;
  assert.equal(countText(1250.5, 1250.5, 'en-US', money, '', ''), '€1,250.50');
  assert.equal(countText(98.6, 99, 'en-US', undefined, '~', ' km'), '~99 km');
});
