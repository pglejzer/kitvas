import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type ComponentOptions, cloneVNode, h, nextTick, type VNode } from 'vue';
import { nodeOf } from '../../../../client/vue/bridge/nodes.ts';
import { modelled, type Sent } from '../../../../client/vue/draw/models.ts';

const Field = {
  props: { modelValue: String },
  emits: ['update:modelValue'],
  render: () => null,
} as unknown as ComponentOptions;

const fieldOf = (props: Record<string, unknown>): VNode =>
  nodeOf(Field, props, null, (child) => child);
const send = (node: VNode, value: string): void => node.props?.['onUpdate:modelValue'](value);

test('a sent value holds until the parent gives another, and asks for a draw', async (t) => {
  const redraw = t.mock.fn();
  const sent: Sent = {};
  const first = modelled(fieldOf({ modelValue: 'a' }), sent, redraw);
  assert.equal(first.props?.modelValue, 'a');

  send(first, 'b');
  await nextTick();
  assert.equal(redraw.mock.callCount(), 1);
  assert.equal(modelled(fieldOf({ modelValue: 'a' }), sent, redraw).props?.modelValue, 'b');
  assert.equal(modelled(fieldOf({ modelValue: 'c' }), sent, redraw).props?.modelValue, 'c');
  // Given up for good: the first value again is the parent's own.
  assert.equal(modelled(fieldOf({ modelValue: 'a' }), sent, redraw).props?.modelValue, 'a');
});

test('a copy a parent made keeps the rule, and both listeners hear what is sent', () => {
  const heard: string[] = [];
  const node = fieldOf({ onUpdateModelValue: (value: string) => heard.push(`page ${value}`) });
  const copy = cloneVNode(node, {
    class: 'wide',
    'onUpdate:modelValue': (value: string) => heard.push(`parent ${value}`),
  });
  const sent: Sent = {};
  send(
    modelled(copy, sent, () => {}),
    'b',
  );
  assert.deepEqual(heard, ['page b', 'parent b']);
  assert.equal(modelled(copy, sent, () => {}).props?.modelValue, 'b');
});

test('a node Vue code made is left as it is', () => {
  const node = h(Field, { modelValue: 'a' });
  assert.equal(
    modelled(node, {}, () => {}),
    node,
  );
});

test('an element found for the changed node is the element of the one its parent holds', () => {
  const node = fieldOf({ modelValue: 'a' });
  const el = {} as Element;
  modelled(node, {}, () => {}).el = el;
  assert.equal(node.el, el);
});
