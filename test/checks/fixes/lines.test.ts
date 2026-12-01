import assert from 'node:assert/strict';
import { test } from 'node:test';

import { changedLines } from '../../../src/checks/domain/fixes/lines.ts';

test('unchanged text changes no line', () => {
  assert.deepEqual(changedLines('a\nb', 'a\nb', 40), []);
});

test('a replaced line is one line out and one in', () => {
  assert.deepEqual(changedLines('a\nb\nc', 'a\nx\nc', 40), ['-b', '+x']);
});

test('an added and a removed line keep their order', () => {
  assert.deepEqual(changedLines('a\nb', 'b\nc', 40), ['-a', '+c']);
});

test('the lines stop at the limit', () => {
  const before = Array.from({ length: 100 }, (_, i) => `old ${i}`).join('\n');
  const after = Array.from({ length: 100 }, (_, i) => `new ${i}`).join('\n');
  assert.equal(changedLines(before, after, 40).length, 40);
});
