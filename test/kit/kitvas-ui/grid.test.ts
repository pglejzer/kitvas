import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gridColumns } from '../../../kits/kitvas-ui/tsx/layout/Grid/grid.ts';

test('parts become columns of those proportions', () => {
  assert.equal(gridColumns([8, 4]), 'minmax(0, 8fr) minmax(0, 4fr)');
});

test('one part is one column', () => {
  assert.equal(gridColumns([1]), 'minmax(0, 1fr)');
});

test('a negative part is no width, never a broken template', () => {
  assert.equal(gridColumns([-2, 3]), 'minmax(0, 0fr) minmax(0, 3fr)');
});
