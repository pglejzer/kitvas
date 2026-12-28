import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Comment, Fragment, h, isVNode, Text, type VNode } from 'vue';
import { slotsOf } from '../../../../client/vue/draw/slots.ts';

const typesOf = (nodes: VNode[] | undefined) => nodes?.map((node) => node.type);

test('no children are no slots', () => {
  assert.deepEqual(slotsOf(null), {});
  assert.deepEqual(slotsOf(undefined), {});
});

test('a list, one node and a text are the default slot', () => {
  const node = h('b');
  assert.deepEqual(slotsOf([node, 'x']).default?.()[0], node);
  assert.equal(slotsOf(node).default?.()[0], node);
  const [text] = slotsOf('x').default?.() ?? [];
  assert.equal(text?.type, Text);
  assert.equal(text?.children, 'x');
});

test('a function is the default slot and gets the scope', () => {
  const [text] = slotsOf((scope: { n: number }) => scope.n).default?.({ n: 3 }) ?? [];
  assert.equal(text?.children, '3');
});

test('an object gives a slot for each name, less the names Vue keeps for itself', () => {
  const slots = slotsOf({
    default: () => 'a',
    title: h('i'),
    none: null,
    _: 1,
    _ctx: null,
    $stable: true,
  });
  assert.deepEqual(Object.keys(slots), ['default', 'title']);
  assert.deepEqual(typesOf(slots.title?.()), ['i']);
});

test('what a slot gives becomes nodes', () => {
  const nodes = slotsOf({
    default: () => ['x', 4, null, false, [h('b'), 'y'], h('i')],
  }).default?.();
  assert.ok(nodes?.every(isVNode));
  assert.deepEqual(typesOf(nodes), [Text, Text, Comment, Comment, Fragment, 'i']);
  assert.equal(nodes?.[1]?.children, '4');
});
