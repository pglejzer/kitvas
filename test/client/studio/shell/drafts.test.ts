import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowsShown } from '../../../../client/studio/shell/drafts.ts';

const WORDS = [
  ['Pricing page pricing-page Acme acme', 'Checkout checkout Orbit orbit'],
  ['Café home'],
];

test('a row stays when the typed words are in its search words, case aside', () => {
  assert.deepEqual(rowsShown('PRIC acme', WORDS), {
    shown: [[true, false], [false]],
    groups: [true, false],
    none: false,
  });
});

test('a group whose rows are all hidden is hidden with them', () => {
  assert.deepEqual(rowsShown('cafe', WORDS), {
    shown: [[false, false], [true]],
    groups: [false, true],
    none: false,
  });
});

test('an empty query shows every row and no line', () => {
  assert.deepEqual(rowsShown('  ', WORDS), {
    shown: [[true, true], [true]],
    groups: [true, true],
    none: false,
  });
});

test('a query nothing matches hides every row and group and shows the line', () => {
  assert.deepEqual(rowsShown('zzz', WORDS), {
    shown: [[false, false], [false]],
    groups: [false, false],
    none: true,
  });
});
