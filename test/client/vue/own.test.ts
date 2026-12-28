import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createRenderer,
  defineComponent,
  nextTick,
  type RenderFunction,
  ref,
  type VNode,
  Fragment as VueFragment,
} from 'vue';
import { app, onReact, usesOf } from '../../../client/vue/own.ts';
import { createElement, Fragment, jsx, jsxDEV, jsxs } from '../../../client/vue/own-jsx.ts';

const Card = {
  name: 'Card',
  props: { heading: String },
  emits: ['update:open'],
  render: () => null,
};

type Slots = Record<string, (scope?: unknown) => unknown>;
const slotsOf = (node: VNode): Slots => node.children as unknown as Slots;

test("a component stays Vue's own, and the uses of the application are kept in order", () => {
  assert.equal(onReact(Card), Card);
  const first = { install: () => {} };
  const second = { install: () => {} };
  app.use(first, { dense: true });
  app.use(second);
  assert.deepEqual(usesOf(), [[first, { dense: true }], [second]]);
});

test("a component's JSX is its Vue node, its names read as a page of kitvas reads them", () => {
  const onUpdateOpen = (): void => {};
  const icon = jsxDEV('i', {});
  const node = jsxDEV(
    Card,
    {
      heading: 'Plan',
      className: 'wide',
      onUpdateOpen,
      icon,
      item: (scope: unknown) => scope,
      children: ['Text', icon],
    },
    'one',
  );
  assert.equal(node.type, Card);
  assert.equal(node.key, 'one');
  assert.deepEqual(node.props, {
    heading: 'Plan',
    class: 'wide',
    'onUpdate:open': onUpdateOpen,
    key: 'one',
  });
  const slots = slotsOf(node);
  assert.equal(slots.icon?.(), icon);
  assert.equal(slots.item?.('scope'), 'scope');
  assert.deepEqual(slots.default?.(), ['Text', icon]);
});

test("an element's JSX is a host node with Vue's names", () => {
  const onChange = (): void => {};
  const label = jsxDEV('label', { htmlFor: 'name', style: { width: 8 }, children: 'Name' });
  assert.equal(label.type, 'label');
  assert.deepEqual(label.props, { for: 'name', style: { width: '8px' } });
  assert.equal(label.children, 'Name');
  assert.deepEqual(jsxDEV('input', { onChange }).props, { onInput: onChange });
  assert.deepEqual(jsxDEV('select', { onChange }).props, { onChange });
  assert.deepEqual(jsxDEV('path', { strokeWidth: 2, d: 'M0 0' }).props, {
    'stroke-width': 2,
    d: 'M0 0',
  });
  assert.deepEqual(jsxDEV('p', { dangerouslySetInnerHTML: { __html: '<b>x</b>' } }).props, {
    innerHTML: '<b>x</b>',
  });
});

test('a fragment, a list and `createElement` make the same nodes', () => {
  const children = [jsx('li', { children: 1 }, 'a'), jsx('li', { children: 2 }, 'b')];
  const group = jsxs(Fragment, { children });
  assert.equal(group.type, VueFragment);
  assert.deepEqual(group.children, children);
  // Text alone in a fragment is a list too: Vue draws only a list there.
  assert.deepEqual(jsx(Fragment, { children: 'x' }).children, ['x']);

  const item = createElement('li', { key: 'a', className: 'on' }, 'One');
  assert.equal(item.key, 'a');
  assert.deepEqual(item.props, { class: 'on', key: 'a' });
  assert.equal(item.children, 'One');
  assert.deepEqual(createElement('ul', null, ...children).children, children);
});

/** A page of text alone, for Vue's own renderer. */
type Part = { text: string; parts: Part[]; parent: Part | null };
const partOf = (text = ''): Part => ({ text, parts: [], parent: null });
const textOf = ({ text, parts }: Part): string => text + parts.map(textOf).join('');
const remove = (part: Part): void => {
  const beside = part.parent?.parts ?? [];
  if (beside.includes(part)) beside.splice(beside.indexOf(part), 1);
  part.parent = null;
};
const { createApp } = createRenderer<Part, Part>({
  createElement: () => partOf(),
  createText: partOf,
  createComment: () => partOf(),
  insert(part, parent, anchor) {
    remove(part);
    const at = anchor ? parent.parts.indexOf(anchor) : parent.parts.length;
    parent.parts.splice(at, 0, part);
    part.parent = parent;
  },
  remove,
  setText(part, text) {
    part.text = text;
  },
  setElementText(part, text) {
    part.parts = [];
    part.text = text;
  },
  parentNode: (part) => part.parent,
  nextSibling: (part) => part.parent?.parts[part.parent.parts.indexOf(part) + 1] ?? null,
  patchProp: () => {},
});

/** Mounts an example anew; answers what the page says. */
function shown(render: RenderFunction): () => string {
  const host = partOf();
  createApp({ render }).mount(host);
  return () => textOf(host);
}

/** A field that shows its value, and what makes each one on a page send another, in order. */
function fields() {
  const sends: ((value: string) => void)[] = [];
  const Field = defineComponent({
    props: { modelValue: String },
    emits: ['update:modelValue'],
    setup(props, { emit }) {
      sends.push((value) => emit('update:modelValue', value));
      return () => `[${props.modelValue ?? ''}]`;
    },
  });
  return { Field, sends };
}

test('a component is given back what it sends, first the value of the example, whose listener hears it', async () => {
  const { Field, sends } = fields();
  const heard: unknown[] = [];
  const example = (): VNode =>
    jsx(Field, { modelValue: 'a', onUpdateModelValue: (value: unknown) => heard.push(value) });
  const text = shown(example);
  assert.equal(text(), '[a]');
  sends[0]?.('b');
  await nextTick();
  assert.equal(text(), '[b]');
  sends[0]?.('c');
  await nextTick();
  assert.equal(text(), '[c]');
  assert.deepEqual(heard, ['b', 'c']);
  // Mounted anew, the example begins with its own value.
  assert.equal(shown(example)(), '[a]');
});

test('two of one component hold a value each', async () => {
  const { Field, sends } = fields();
  const text = shown(() =>
    jsxs('div', { children: [jsx(Field, {}), jsx(Field, { modelValue: 'x' })] }),
  );
  sends[0]?.('b');
  await nextTick();
  assert.equal(text(), '[b][x]');
  sends[1]?.('y');
  await nextTick();
  assert.equal(text(), '[b][y]');
});

test('a held value stays when the component around it draws again', async () => {
  const { Field, sends } = fields();
  const turn = ref(0);
  const Box = defineComponent({
    setup:
      (_, { slots }) =>
      () => [String(turn.value), slots.default?.()],
  });
  const text = shown(() => jsx(Box, { children: jsx(Field, { modelValue: 'a' }) }));
  sends[0]?.('b');
  await nextTick();
  turn.value = 1;
  await nextTick();
  assert.equal(text(), '1[b]');
});

test('a value sent while the component is set up is held too', async () => {
  const Eager = defineComponent({
    props: { open: String },
    emits: ['update:open'],
    setup(props, { emit }) {
      emit('update:open', 'yes');
      return () => props.open ?? 'no';
    },
  });
  const text = shown(() => jsx(Eager, {}));
  await nextTick();
  assert.equal(text(), 'yes');
});
