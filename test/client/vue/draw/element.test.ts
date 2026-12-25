import assert from 'node:assert/strict';
import { test } from 'node:test';
import { h, shallowRef } from 'vue';
import { attributesOf } from '../../../../client/vue/draw/attributes.ts';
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

// Failed while the bar was set to 0 alone: one that tells no value stood empty and did not run.
test('a progress bar given no value has none, as Vue takes the attribute back', () => {
  const removed: string[] = [];
  const el = {
    tagName: 'PROGRESS',
    value: 0,
    removeAttribute: (name: string) => removed.push(name),
  };
  patchFields(el as unknown as Element, { value: 40 }, null);
  assert.deepEqual([el.value, removed], [40, []]);
  patchFields(el as unknown as Element, { value: undefined }, { value: 40 });
  assert.deepEqual([el.value, removed], [0, ['value']]);
});

// Failed while React was given it: it drew the same and said that the attribute is not valid.
test('an attribute named like one of ARIA is written on the element, not given to React', () => {
  const written: Record<string, string> = {};
  const el = {
    setAttribute: (name: string, value: string) => Object.assign(written, { [name]: value }),
    removeAttribute: (name: string) => delete written[name],
  } as unknown as Element;
  const props = { 'aria-datavalues': 3, 'aria-label': 'Hue' };
  assert.deepEqual(attributesOf('div', props), { 'aria-label': 'Hue' });
  patchFields(el, props, null);
  assert.deepEqual(written, { 'aria-datavalues': '3' });
  patchFields(el, { 'aria-label': 'Hue' }, props);
  assert.deepEqual(written, {});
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
