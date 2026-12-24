import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ReactElement, ReactNode } from 'react';
import {
  createVNode,
  defineComponent,
  Fragment,
  h,
  isVNode,
  KeepAlive,
  Suspense,
  Teleport,
  Transition,
} from 'vue';
import { toNode } from '../../../../client/vue/bridge/nodes.ts';
import { draw } from '../../../../client/vue/draw/draw.ts';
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
