import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ComponentOptions } from 'vue';
import { givenOf } from '../../../../client/vue/bridge/given.ts';
import { loadDep } from '../../../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/env/paths.ts';

const { createElement } = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);

const Field = {
  name: 'Field',
  props: {
    label: String,
    'prepend-icon': String,
    items: Array,
    modelValue: String,
    format: Function,
    'onClick:append': Function,
  },
  emits: ['update:modelValue', 'row-click', 'click:clear', 'keydown'],
} as unknown as ComponentOptions;

const asItIs = (child: unknown): unknown => child;
const handler = (): void => {};
const items = [{ title: 'One' }];

test("a name React gives becomes the name Vue's component knows", () => {
  const table: [string, unknown, string, unknown?][] = [
    ['label', 'Name', 'label'],
    ['prependIcon', 'star', 'prependIcon'],
    ['items', items, 'items'],
    ['modelValue', 'a', 'modelValue'],
    ['format', handler, 'format'],
    ['onClickAppend', handler, 'onClick:append'],
    ['onUpdateModelValue', handler, 'onUpdate:modelValue'],
    ['onRowClick', handler, 'onRowClick'],
    ['onClickClear', handler, 'onClick:clear'],
    // Not declared: what every element has, in Vue's spelling.
    ['className', 'wide', 'class'],
    ['htmlFor', 'name', 'for'],
    [
      'style',
      { width: 10, opacity: 0.5, '--gap': 2, color: 'red' },
      'style',
      { width: '10px', opacity: 0.5, '--gap': 2, color: 'red' },
    ],
    ['onClick', handler, 'onClick'],
    ['onKeyDown', handler, 'onKeydown'],
    ['onMouseEnter', handler, 'onMouseenter'],
    ['onDoubleClick', handler, 'onDblclick'],
    ['onTouchStartCapture', handler, 'onTouchstartCapture'],
    ['onGotPointerCapture', handler, 'onGotpointercapture'],
    ['onSomethingElse', handler, 'onSomethingElse'],
    ['data-part', 'a', 'data-part'],
    ['title', 'Text', 'title'],
  ];
  for (const [name, value, to, kept = value] of table) {
    const { props, slots } = givenOf(Field, { [name]: value }, asItIs);
    assert.deepEqual(props, { [to]: kept }, name);
    assert.deepEqual(Object.keys(slots), [], name);
  }
});

test('content becomes a slot, under its name and its kebab spelling', () => {
  const icon = createElement('i');
  const table: [string, unknown, string[]][] = [
    ['children', 'Text', ['default']],
    ['children', false, ['default']],
    ['children', undefined, []],
    // A declared prop, given an element.
    ['prependIcon', icon, ['prependIcon', 'prepend-icon']],
    ['appendInner', icon, ['appendInner', 'append-inner']],
    ['details', ['Text', icon], ['details']],
    ['item', () => icon, ['item']],
  ];
  for (const [name, value, names] of table) {
    const { props, slots } = givenOf(Field, { [name]: value }, asItIs);
    assert.deepEqual(props, {}, name);
    assert.deepEqual(Object.keys(slots), names, name);
  }
});

test('a slot gives its value, or what its function makes of the scope, each through `node`', () => {
  const node = (child: unknown): unknown => ({ node: child });
  const { slots } = givenOf(
    Field,
    { children: 'Text', item: (scope: { text: string }) => scope.text },
    node,
  );
  assert.deepEqual(slots.default?.(), { node: 'Text' });
  assert.deepEqual(slots.item?.({ text: 'One' }), { node: 'One' });
});

test('a ref of React gets the root element of what Vue holds', () => {
  const ref: { current: unknown } = { current: null };
  const seen: unknown[] = [];
  const give = (value: unknown): ((held: unknown) => void) =>
    givenOf(Field, { ref: value }, asItIs).props.ref as (held: unknown) => void;
  give(ref)({ $el: 'root' });
  assert.equal(ref.current, 'root');
  give(ref)(null);
  assert.equal(ref.current, null);
  const heard = (el: unknown): void => {
    seen.push(el);
  };
  give(heard)({ $el: 'root' });
  assert.deepEqual(seen, ['root']);
});
