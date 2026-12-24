import assert from 'node:assert/strict';
import { test } from 'node:test';
import { h, shallowRef } from 'vue';
import { setRef } from '../../../../client/vue/draw/element.ts';

test('an element that leaves empties its ref only while the ref holds it', () => {
  const held = shallowRef<unknown>(null);
  const { ref } = h('p', { ref: held });
  const [old, next] = [{}, {}];
  setRef(ref, null, old, null);
  setRef(ref, null, next, null);
  setRef(null, ref, old, null);
  assert.equal(held.value, next);
  setRef(null, ref, next, null);
  assert.equal(held.value, null);
});

test('a ref of a list gathers its elements and loses the one that goes', () => {
  const held = shallowRef<unknown>(null);
  const { ref } = h('li', { ref: held, ref_for: true });
  setRef(ref, null, 'a', null);
  setRef(ref, null, 'b', null);
  assert.deepEqual(held.value, ['a', 'b']);
  setRef(null, ref, 'a', null);
  assert.deepEqual(held.value, ['b']);
});
