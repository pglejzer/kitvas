import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clamp, shortHash } from '../../../src/shared/values/numbers.ts';

test('shortHash gives the known FNV-1a value of a text', () => {
  assert.equal(shortHash(''), 0x811c9dc5);
  assert.equal(shortHash('a'), 0xe40c292c);
});

test('clamp holds a value between low and high', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(clamp(0, 0, 10), 0);
  assert.equal(clamp(10, 0, 10), 10);
});
