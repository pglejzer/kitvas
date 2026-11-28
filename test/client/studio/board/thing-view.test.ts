// What a thing's label offers by its marks (plan 31, CB1 and CC4): Put back for a thing with a home,
// Use, Discard and Compare for one of Claude's variants, nothing for the rest. A variant thing
// whose mark is gone (the person edited it) offers nothing any more.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actsOf } from '../../../../client/studio/board/thing-view.ts';
import { thingsAfter } from '../../../../client/studio/edit/board/board-sync.ts';
import type { Thing } from '../../../../src/shared/values/board.ts';

const plain: Thing = { name: 'Variant1', x: 0, y: 0, box: 300, card: 1280 };

test('the label offers the buttons that go with the marks', () => {
  assert.deepEqual(actsOf(plain), []);
  const home = { anchor: 'sections/Hero:section/h1', place: 'after' } as const;
  assert.deepEqual(actsOf({ ...plain, home }), ['put-back']);
  assert.deepEqual(actsOf({ ...plain, variant: { request: 'r1', index: 0 } }), [
    'use',
    'discard',
    'compare',
  ]);
});

test('after the mark is taken off the label has no Use', () => {
  const marked: Thing = { ...plain, variant: { request: 'r1', index: 1 } };
  const [after] = thingsAfter([marked], [{ op: 'unmarkThing', name: 'Variant1' }]);
  assert.deepEqual(actsOf(after ?? marked), []);
});
