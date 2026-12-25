import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ComponentProps, FunctionComponent, JSX, ReactElement, ReactNode } from 'react';
import {
  type ComponentOptions,
  type ComponentPublicInstance,
  type DefineComponent,
  defineComponent,
  Fragment,
  type FunctionalComponent,
  h,
  type InputHTMLAttributes,
  isVNode,
  type SlotsType,
  type VNode,
  type VNodeChild,
} from 'vue';
import type { OnReact } from '../../../../client/vue/api.d.ts';
import { heldElement, toNode } from '../../../../client/vue/bridge/nodes.ts';
import { onReact } from '../../../../client/vue/bridge/on-react.ts';
import { loadDep } from '../../../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/env/paths.ts';

const React = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  [PLUGIN_ROOT],
);

type Slots = Record<string, ((scope?: unknown) => VNode[]) | undefined>;
type Context = { slots: Slots; emit(event: string, value: unknown): void };

const bridged = (component: object): FunctionComponent<Record<string, unknown>> =>
  onReact(component as ComponentOptions);
const el = React.createElement;

const Panel = {
  name: 'Panel',
  props: { heading: String },
  setup: (props: { heading?: string }, { slots }: Context) => {
    return () =>
      h('section', [
        h('h2', [slots.heading?.() ?? props.heading]),
        slots.default?.(),
        slots.item?.({ text: 'One' }),
      ]);
  },
};
const Item = { name: 'Item', setup: () => () => h('b', 'item') };
const Foreign = ({ children }: { children?: ReactNode }): ReactElement => el('em', null, children);

const PanelInReact = bridged(Panel);
const ItemInReact = bridged(Item);

test('children, a named slot and a scoped slot are drawn, and the rest falls to the root', () => {
  assert.equal(
    renderToStaticMarkup(
      el(
        PanelInReact,
        {
          heading: el('i', null, 'Plan'),
          item: ({ text }: { text: string }) => el('u', null, text),
          className: 'wide',
          'data-part': 'a',
        },
        'Text',
        el(ItemInReact),
        el(Foreign, null, 'held'),
      ),
    ),
    '<section class="wide" data-part="a"><h2><i>Plan</i></h2>Text<b>item</b><em>held</em><u>One</u></section>',
  );
  assert.equal(PanelInReact.displayName, 'Panel');
});

test("a bridged component is a real node in another's slot, a foreign one is held", () => {
  const item = toNode(el(ItemInReact, { key: 'a', title: 'x' })) as VNode;
  assert.equal(item.type, Item);
  assert.equal(item.key, 'a');
  assert.deepEqual(item.props, { title: 'x', key: 'a' });

  const foreign = el(Foreign);
  const held = toNode(foreign) as VNode;
  assert.equal(heldElement(held), foreign);
  assert.equal(heldElement(item), undefined);
});

test('a host element is a real node when all it holds can be one', () => {
  const real = toNode(el('p', { className: 'a' }, 'Text', el(ItemInReact))) as VNode;
  assert.equal(real.type, 'p');
  assert.deepEqual(real.props, { class: 'a' });
  const mixed = el('p', null, el('span', null, el(Foreign)));
  assert.equal(heldElement(toNode(mixed) as VNode), mixed);
});

test("a fragment's content and a list are taken one by one; text and empty values stay", () => {
  const group = toNode(el(React.Fragment, { key: 'g' }, el(ItemInReact), el(Foreign))) as VNode;
  assert.equal(group.type, Fragment);
  assert.equal(group.key, 'g');
  const [item, foreign] = group.children as VNode[];
  assert.equal(item?.type, Item);
  assert.ok(foreign && isVNode(foreign) && heldElement(foreign));
  assert.deepEqual(toNode(['Text', 1, null, false]), ['Text', 1, null, false]);
});

test('a model starts with what the parent gives, and the parent hears what is sent', () => {
  const Field = {
    name: 'Field',
    props: { modelValue: String },
    emits: ['update:modelValue'],
    setup: (props: { modelValue?: string }, { emit }: Context) => {
      emit('update:modelValue', 'b');
      return () => h('output', [props.modelValue]);
    },
  };
  const heard: unknown[] = [];
  const onUpdateModelValue = (value: unknown): void => {
    heard.push(value);
  };
  assert.equal(
    renderToStaticMarkup(el(bridged(Field), { modelValue: 'a', onUpdateModelValue })),
    '<output>a</output>',
  );
  assert.deepEqual(heard, ['b']);
});

// The type check proves these: a wrong name or type in `api.d.ts` fails it.
type Input = DefineComponent<{
  label?: string;
  'onUpdate:modelValue'?: (value: string) => unknown;
  'onClick:append'?: (event: MouseEvent) => unknown;
}> & {
  new (): { $slots: { default(): unknown; 'append-inner'(scope: { size: number }): unknown } };
};
type Tag = FunctionalComponent<{ label?: string }>;

test('the types of `onReact` name props, events and slots as React does', () => {
  const input: ComponentProps<OnReact<Input>> = {
    label: 'Name',
    onUpdateModelValue: (value) => value.trim(),
    onClickAppend: (event) => event.preventDefault(),
    appendInner: ({ size }) => size.toFixed(),
    className: 'wide',
    tabIndex: 0,
  };
  const tag: ComponentProps<OnReact<Tag>> = { label: 'New', title: 'x' };
  const keepsItsType: number extends (typeof tag)['label'] ? false : true = true;
  assert.deepEqual([input.label, tag.label, keepsItsType], ['Name', 'New', true]);
});

test('a slot the option `slots` names is a function of its data, and the children stay', () => {
  const Listed = defineComponent({
    slots: Object as SlotsType<{ item(scope: { seed: { name: string }; at?: number }): unknown }>,
  });
  const listed: ComponentProps<OnReact<typeof Listed, 'item' | 'default'>> = {
    item: ({ seed, at }) => seed.name.repeat(at ?? 1),
    children: 'Text',
  };
  assert.equal(listed.children, 'Text');
});

/** What a package registers for templates, where it may type slots its exports do not name. */
type Registered<S> = new () => { $props: { label?: number; extra?: string }; $slots: S };
type Untyped = new () => ComponentPublicInstance<{ label?: string }>;
declare module 'vue' {
  interface GlobalComponents {
    AcmeEntry: Registered<{ prepend(): unknown; item(scope: { size: number }): unknown }>;
    AcmeSame: Untyped;
    AcmeUnread: ReturnType<typeof JSON.parse>;
  }
}

test('a component whose own type says no slots has those of the type it is registered under, with their data', () => {
  type Props = ComponentProps<OnReact<Untyped, 'item', never, unknown, 'AcmeEntry' | 'default'>>;
  const entry: Props = {
    // Its props stay those of its own type.
    label: 'Name',
    prepend: el('i'),
    item: ({ size }) => size.toFixed(),
  };
  const hasExtra: 'extra' extends keyof Props ? true : false = false;
  assert.deepEqual([Object.keys(entry), hasExtra], [['label', 'prepend', 'item'], false]);
});

test('the registered type changes nothing where the own type says its slots, or where it says none itself', () => {
  type Keys<C, Name extends string> = keyof ComponentProps<
    OnReact<C, 'menu' | '*', never, unknown, Name>
  >;
  type Equal<A, B> = [A, B] extends [B, A] ? true : false;
  const own: Equal<Keys<Input, 'AcmeEntry'>, Keys<Input, never>> = true;
  const same: Equal<Keys<Untyped, 'AcmeSame'>, Keys<Untyped, never>> = true;
  const unread: Equal<Keys<Untyped, 'AcmeUnread'>, Keys<Untyped, never>> = true;
  const absent: Equal<Keys<Untyped, 'AcmeAbsent'>, Keys<Untyped, never>> = true;
  assert.deepEqual([own, same, unread, absent], [true, true, true, true]);
});

test('slots whose names have a form are props of that form, and alone they leave no children', () => {
  const Cells = defineComponent({
    slots: Object as SlotsType<{ [name: `cell-${string}`]: (scope: { row: string }) => unknown }>,
  });
  type Props = ComponentProps<OnReact<typeof Cells, `cell-${string}`>>;
  const cells: Props = { 'cell-route': ({ row }) => row.trim() };
  const hasChildren: 'children' extends keyof Props ? true : false = false;
  assert.deepEqual([Object.keys(cells), hasChildren], [['cell-route'], false]);
});

test('a listener may type more narrowly what the option `emits` names, and a model has the type of its prop', () => {
  const Picker = defineComponent({
    props: { modelValue: String },
    emits: {} as { pick: (id: unknown, at?: number) => void; idle: null },
  });
  type Sent = 'pick' | 'idle' | 'update:modelValue';
  const picker: ComponentProps<OnReact<typeof Picker, never, Sent>> = {
    onPick: (id: string) => id.trim(),
    onUpdateModelValue: (value) => value.trim(),
  };
  assert.deepEqual(Object.keys(picker), ['onPick', 'onUpdateModelValue']);
});

type Table = DefineComponent<{ columns: { key: string; render?: (row: string) => VNodeChild }[] }>;

test('where a component takes a node of Vue, a page may write its own element', () => {
  const Cell: FunctionComponent<{ text: string }> = ({ text }) => el('b', null, text);
  // What `<Cell text={…} />` is to a page's types.
  const jsx = (props: { text: string }) => el(Cell, props) as unknown as JSX.Element;
  const { columns }: ComponentProps<OnReact<Table>> = {
    columns: [{ key: 'name', render: (row) => jsx({ text: row }) }],
  };
  const Rows = {
    name: 'Rows',
    props: { columns: Array },
    setup: (props: { columns: { render(row: string): VNodeChild }[] }) => () =>
      h(
        'tr',
        props.columns.map((column) => h('td', [column.render('One')])),
      ),
  };
  assert.equal(
    renderToStaticMarkup(el(bridged(Rows), { columns })),
    '<tr><td><b>One</b></td></tr>',
  );
});

type FieldState = 'checked' | 'defaultChecked' | 'defaultValue' | 'onChange' | 'value';
type StateOf<C> = Extract<keyof ComponentProps<OnReact<C>>, FieldState>;
type Choice = FunctionalComponent<{ value?: string; onChange?: (value: string) => void }>;

test("the types of `onReact` name a field's state only where the component declares it", () => {
  const none: [StateOf<Tag>] extends [never] ? true : false = true;
  const choice: Record<StateOf<Choice>, true> = { value: true, onChange: true };
  // One that takes every attribute of a field passes React's on.
  const passes: Record<StateOf<FunctionalComponent<InputHTMLAttributes>>, true> = {
    checked: true,
    onChange: true,
    value: true,
  };
  assert.deepEqual([none, choice.value, passes.checked], [true, true, true]);
});
