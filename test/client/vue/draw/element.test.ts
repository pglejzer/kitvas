import assert from 'node:assert/strict';
import { test } from 'node:test';
import { h, shallowRef } from 'vue';
import { setRef } from '../../../../client/vue/draw/element.ts';
import { patchFields } from '../../../../client/vue/draw/fields.ts';

/** An element that only tells what is done to its style. */
function styled() {
  const done: string[][] = [];
  const el = {
    style: {
      setProperty: (...given: string[]) => done.push(['set', ...given]),
      removeProperty: (name: string) => done.push(['remove', name]),
    },
  } as unknown as Element;
  return { el, done };
}

test('a declaration that says `!important` is set on the element with its priority', () => {
  const { el, done } = styled();
  const style = { marginTop: '4px !important', '--gap-size': '2!important', color: 'red' };
  patchFields(el, { style }, null);
  assert.deepEqual(done, [
    ['set', 'margin-top', '4px', 'important'],
    ['set', '--gap-size', '2', 'important'],
  ]);
});

test('a later style is written whole, without what it has no more and the `display` it keeps', () => {
  const { el, done } = styled();
  const before = { style: 'color: red !important; width: 1px; display: flex' };
  const style = { background: 'blue', WebkitBoxOrient: 'vertical', display: 'flex', color: 'red' };
  patchFields(el, { style }, before);
  assert.deepEqual(done, [
    ['remove', 'width'],
    ['set', 'background', 'blue', ''],
    ['set', '-webkit-box-orient', 'vertical', ''],
    ['set', 'color', 'red', ''],
  ]);
  done.length = 0;
  patchFields(el, {}, before);
  assert.deepEqual(done, [
    ['remove', 'color'],
    ['remove', 'width'],
    ['remove', 'display'],
  ]);
});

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
