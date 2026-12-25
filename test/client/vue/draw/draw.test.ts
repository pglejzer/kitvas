import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ReactElement, ReactNode } from 'react';
import {
  cloneVNode,
  createCommentVNode,
  createVNode,
  defineComponent,
  Fragment,
  h,
  isVNode,
  KeepAlive,
  renderSlot,
  Suspense,
  Teleport,
  Transition,
  type VNode,
} from 'vue';
import { toNode } from '../../../../client/vue/bridge/nodes.ts';
import { onReact } from '../../../../client/vue/bridge/on-react.ts';
import { draw, drawAll } from '../../../../client/vue/draw/draw.ts';
import { inject, provide } from '../../../../client/vue/instance/hooks.ts';
import { current, drawing } from '../../../../client/vue/instance/instance.ts';
import { loadDep } from '../../../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../../../src/shared/env/paths.ts';

const React = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);
const { renderToStaticMarkup } = await loadDep<typeof import('react-dom/server')>(
  'react-dom/server',
  [PLUGIN_ROOT],
);

const html = (node: unknown): string => renderToStaticMarkup(draw(node, null));
const element = (node: ReactNode): ReactElement => node as ReactElement;
const written = (node: VNode): unknown =>
  (draw(node, null) as ReactElement<Record<string, unknown>>).props['data-ks-written'];

const Box = defineComponent({
  name: 'Box',
  setup: (_, { slots }) => {
    provide('tone', 'dark');
    return () => h('section', null, [slots.default?.({ n: 1 })]);
  },
});
const Label = defineComponent({
  name: 'Label',
  setup: () => {
    const tone = inject('tone', 'none');
    return () => h('b', null, String(tone));
  },
});

// Failed while such slots were drawn as the text "[object Object]".
test('an element given slots with none to draw is empty', () => {
  assert.equal(
    html(h('tiny-icon', { role: 'img' }, {} as never)),
    '<tiny-icon role="img"></tiny-icon>',
  );
  assert.equal(html(h('p', null, { default: () => 'Go' } as never)), '<p>Go</p>');
});

test('a component a page gives as a child keeps the props the page wrote, also once it is copied', () => {
  const given = React.createElement(onReact({ setup: () => () => h('i') }), {
    'data-ks': 'a:Label',
    onPick: Number,
  });
  const made = toNode(given) as VNode;
  for (const node of [made, cloneVNode(made, { class: 'x' })]) {
    assert.equal(written(node), given.props);
  }
  assert.equal(written(h(Label)), undefined);
  // A tag too: what it holds is drawn from nodes of Vue's, and a carry reads the elements written.
  const list = React.createElement('dl', { 'data-ks': 'a:dl' }, [React.createElement('dt')]);
  const tag = toNode(list) as VNode;
  assert.equal(written(tag), list.props);
  assert.equal(written(cloneVNode(tag, { class: 'x' })), list.props);
});

test('text, numbers, lists and empty values', () => {
  assert.equal(html('a & b'), 'a &amp; b');
  assert.equal(html(0), '0');
  assert.equal(html([h('i'), 'x', null, false, undefined]), '<i></i>x');
  assert.equal(html(createVNode(Fragment, null, [h('i'), [h('b'), 'y']])), '<i></i><b></b>y');
  assert.equal(html(h('p', null, [h(Teleport, { to: 'body' }, [h('i')])])), '<p></p>');
});

test('a host element takes its attributes and its children', () => {
  assert.equal(
    html(h('label', { class: ['a', { b: true }], for: 'x', onClick: () => {} }, ['Name'])),
    '<label class="a b" for="x">Name</label>',
  );
  assert.equal(html(h('br')), '<br/>');
});

test('an element a person edits holds children with no warning, as in Vue', (t) => {
  const warned = t.mock.method(console, 'error', () => {});
  assert.equal(
    html(h('span', { contenteditable: 'true' }, ['dd'])),
    '<span contentEditable="true">dd</span>',
  );
  assert.equal(warned.mock.callCount(), 0);
});

test('an element that held text and was cloned with other children shows them as text, as in Vue', () => {
  const cloned = createVNode(h('b', 'Old'), null, { default: () => [h('i', 'New')] });
  assert.equal(html(cloned), '<b>[object Object]</b>');
  assert.equal(
    html(createVNode(h('b'), null, { default: () => [h('i', 'New')] })),
    '<b><i>New</i></b>',
  );
});

test("an option's text may come from a list: React reads its value from the text", (t) => {
  const warned = t.mock.method(console, 'error', () => {});
  const given = h(Fragment, null, ['Room ', [2, null], createCommentVNode('none')]);
  const option = draw(h('option', null, [given]), null);
  assert.equal(
    renderToStaticMarkup(React.createElement('select', { defaultValue: 'Room 2' }, option)),
    '<select><option selected="">Room 2</option></select>',
  );
  assert.equal(warned.mock.callCount(), 0);
});

test("an HTML element's tag is in lower case, a drawing element keeps its own", (t) => {
  const warned = t.mock.method(console, 'error', () => {});
  assert.equal(html(h('BUTTON', 'Go')), '<button>Go</button>');
  assert.equal(html(h('INPUT', { value: 3 })), '<input value="3"/>');
  assert.equal(
    html(h('svg', [h('linearGradient')])),
    '<svg><linearGradient></linearGradient></svg>',
  );
  assert.equal(warned.mock.callCount(), 0);
});

test('markup and text among the props win over the children', () => {
  assert.equal(html(h('p', { innerHTML: '<i>a</i>' }, 'b')), '<p><i>a</i></p>');
  assert.equal(html(h('p', { textContent: 'a' }, 'b')), '<p>a</p>');
});

test('a component in a slot sees what the component around the slot provides', () => {
  assert.equal(html(h(Label)), '<b>none</b>');
  const Page = defineComponent({
    setup: () => () => h(Box, null, { default: () => h('p', null, [h(Label)]) }),
  });
  assert.equal(html(h(Page)), '<section><p><b>dark</b></p></section>');
});

test('a component finds itself among the parts of the one around it while it sets up, as in Vue', () => {
  const places: number[] = [];
  const Row = defineComponent({
    name: 'Row',
    setup: () => {
      const own = current();
      const walk = (node: unknown): unknown[] => {
        if (Array.isArray(node)) return node.flatMap(walk);
        if (!isVNode(node)) return [];
        if (node.type === Row) return [node.component];
        return [...walk(node.children), ...walk(node.component?.subTree)];
      };
      places.push(walk(own?.parent?.vnode).indexOf(own));
      return () => h('i');
    },
  });
  html(h(Box, null, { default: () => [h(Row), h('p', null, [h(Row)])] }));
  assert.deepEqual(places, [0, 1]);
});

test('a slot runs in the instance it is written in, and gets the scope', () => {
  const seen: unknown[] = [];
  const Page = defineComponent({
    name: 'Page',
    setup: () => () =>
      h(Box, null, {
        default: ({ n }: { n: number }) => {
          seen.push(drawing()?.type.name, n);
          return 'x';
        },
      }),
  });
  assert.equal(html(h(Page)), '<section>x</section>');
  assert.deepEqual(seen, ['Page', 1]);
});

test('a component whose root is a list draws all of it', () => {
  const Pair = defineComponent({ setup: () => () => [h('dt', null, 'a'), h('dd', null, 'b')] });
  assert.equal(html(h('dl', null, [h(Pair)])), '<dl><dt>a</dt><dd>b</dd></dl>');
});

test('a key goes along as text, and children with no key ask for none', (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const list = h(
    'ul',
    null,
    [1, 2].map((id) => h('li', { key: id }, String(id))),
  );
  assert.equal(html(list), '<ul><li>1</li><li>2</li></ul>');
  assert.equal(element(draw(h('li', { key: 1 }), null)).key, '1');
  assert.equal(html(h('ol', null, [h('li'), h('li')])), '<ol><li></li><li></li></ol>');
  assert.equal(errors.mock.callCount(), 0);
});

test('each kind of component is a type of its own to React', () => {
  const typeOf = (node: unknown) => element(draw(node, null)).type;
  assert.equal(typeOf(h(Label)), typeOf(h(Label)));
  assert.notEqual(typeOf(h(Label)), typeOf(h(Box)));
  assert.notEqual(typeOf(h('i')), typeOf(h('b')));
});

test('a held React element is given back as it was made', () => {
  const Mark = () => React.createElement('mark', null, 'm');
  const held = React.createElement(Mark);
  assert.equal(draw(toNode(held), null), held);
  assert.equal(html(h('p', null, [toNode(held) as ReturnType<typeof h>])), '<p><mark>m</mark></p>');
});

test('a teleport that is disabled draws in place', () => {
  assert.equal(html(h(Teleport, { to: 'body', disabled: true }, [h('i')])), '<i></i>');
});

test('the built-in components draw their default slot', () => {
  const slot = { default: () => h(Label) };
  assert.equal(html(h(Transition, null, slot)), '<b>none</b>');
  assert.equal(html(h(Suspense, null, slot)), '<b>none</b>');
  assert.match(html(h(KeepAlive, null, slot)), /<b>none<\/b>/);
});

type Draw = (slots: Parameters<typeof renderSlot>[0]) => unknown;

/** A component as one with scoped styles ships. */
const scoped = (id: string, render: Draw) =>
  Object.assign(
    defineComponent({
      setup:
        (_, { slots }) =>
        () =>
          render(slots) as VNode,
    }),
    { __scopeId: id },
  );

const Leaf = scoped('data-v-leaf', () => h('p', null, [h('i')]));

test('an element of a scoped component takes its scope', () => {
  const Card = scoped('data-v-card', () => h('div', null, [h('span')]));
  assert.equal(html(h(Card)), '<div data-v-card=""><span data-v-card=""></span></div>');
});

test("the root of a child component takes the parent's scope too, what is in it only its own", () => {
  const Around = scoped('data-v-around', () => h('div', null, [h(Leaf)]));
  assert.equal(
    html(h(Around)),
    '<div data-v-around=""><p data-v-leaf="" data-v-around=""><i data-v-leaf=""></i></p></div>',
  );
});

test('slot content takes the scope of who wrote it and the slot scope of who shows it', () => {
  const Shell = scoped('data-v-shell', (slots) =>
    h('section', null, [renderSlot(slots, 'default')]),
  );
  const Page = scoped('data-v-page', () =>
    h(Shell, null, { default: () => [h('b', null, [h('i')])] }),
  );
  assert.equal(
    html(h(Page)),
    '<section data-v-shell="" data-v-page="">' +
      '<b data-v-page="" data-v-shell-s=""><i data-v-page="" data-v-shell-s=""></i></b></section>',
  );
});

test('a component that is all another drew takes the scopes of each one above', () => {
  const Middle = scoped('data-v-middle', () => h(Leaf));
  const Outer = scoped('data-v-outer', () => h('div', null, [h(Middle)]));
  assert.equal(
    html(h(Outer)),
    '<div data-v-outer=""><p data-v-leaf="" data-v-middle="" data-v-outer="">' +
      '<i data-v-leaf=""></i></p></div>',
  );
});

test("a component whose tree is a list takes no parent's scope, unless it is one root and comments", () => {
  const Pair = scoped('data-v-pair', () => [h('dt'), h('dd')]);
  const Noted = scoped('data-v-noted', () =>
    createVNode(Fragment, null, [createCommentVNode('note'), h('dt')], 2048),
  );
  const List = scoped('data-v-list', () => h('dl', null, [h(Pair), h(Noted)]));
  assert.equal(
    html(h(List)),
    '<dl data-v-list=""><dt data-v-pair=""></dt><dd data-v-pair=""></dd>' +
      '<dt data-v-noted="" data-v-list=""></dt></dl>',
  );
});

test('a built-in that is all a component drew hands the scopes on to its child', () => {
  const Faded = scoped('data-v-faded', () => h(Transition, null, { default: () => [h(Leaf)] }));
  const Around = scoped('data-v-around', () => h('div', null, [h(Faded)]));
  assert.equal(
    html(h(Around)),
    '<div data-v-around=""><p data-v-leaf="" data-v-faded="" data-v-around="">' +
      '<i data-v-leaf=""></i></p></div>',
  );
});

test('a component with an async setup draws nothing until it answers', () => {
  const Late = defineComponent({
    async setup() {
      await Promise.resolve();
      return { word: 'late' };
    },
    render: () => h('i'),
  });
  assert.equal(html(h('p', null, [h(Late)])), '<p></p>');
});

test('siblings that share a key are both drawn, each under a key of its own', () => {
  const list = drawAll([h('i', { key: 1 }), h('b', { key: 1 }), h('u')], null);
  assert.deepEqual(
    list.map((one) => element(one).key),
    ['1', '1:1', null],
  );
});

test('a component that drew a list, or no element, has a place marked before what it drew', () => {
  // A page: on a server nothing is marked.
  Object.defineProperty(globalThis, 'document', { value: {}, configurable: true });
  try {
    const slot = { default: () => [h('i')] };
    const Through = defineComponent({ setup: (_, ctx) => () => renderSlot(ctx.slots, 'default') });
    const None = defineComponent({ setup: () => () => null });
    const One = defineComponent({ setup: () => () => h('b') });
    assert.equal(html(h(Through, null, slot)), '<template></template><i></i>');
    assert.equal(html(h(None)), '<template></template>');
    assert.equal(html(h(One)), '<b></b>');
  } finally {
    Reflect.deleteProperty(globalThis, 'document');
  }
});
