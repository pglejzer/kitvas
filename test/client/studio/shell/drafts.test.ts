import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rowsShown } from '../../../../client/studio/shell/drafts.ts';

const WORDS = ['Pricing page pricing-page', 'Checkout checkout', 'Café home'];

test('a row stays when the typed text is in its title or slug, case aside', () => {
  assert.deepEqual(rowsShown('PRIC', WORDS), { shown: [true, false, false], none: false });
  assert.deepEqual(rowsShown('cafe', WORDS), { shown: [false, false, true], none: false });
});

test('an empty query shows every row and no line', () => {
  assert.deepEqual(rowsShown('  ', WORDS), { shown: [true, true, true], none: false });
});

test('a query nothing matches hides every row and shows the line', () => {
  assert.deepEqual(rowsShown('zzz', WORDS), { shown: [false, false, false], none: true });
});
