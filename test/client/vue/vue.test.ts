import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as Own from 'vue';
import { slotsOf } from '../../../client/vue/draw/slots.ts';
import { app } from '../../../client/vue/instance/app.ts';
import { type Instance, type Slots, start, treeOf } from '../../../client/vue/instance/instance.ts';
import * as Vue from '../../../client/vue/vue.ts';
import { loadDep } from '../../../src/shared/deps/deps.ts';
import { PLUGIN_ROOT } from '../../../src/shared/env/paths.ts';

const React = await loadDep<typeof import('react')>('react', [PLUGIN_ROOT]);

const life = (part: object, slots: Slots = {}): Instance => {
  const type = part as Own.ComponentOptions;
  return start(type, Own.createVNode(type), slots, null, () => {});
};

function rootOf(inst: Instance): Own.VNode {
  const tree = treeOf(inst);
  assert.ok(tree);
  return tree;
}

test('every name of Vue is there; what needs no instance is the original', () => {
  for (const name of Object.keys(Own)) assert.ok(name in Vue, name);
  assert.equal(Vue.ref, Own.ref);
  assert.equal(Vue.withCtx, Own.withCtx);
  assert.equal(Vue.Transition, Own.Transition);
  assert.notEqual(Vue.onMounted, Own.onMounted);
});

test('a setup and a render both see their instance', () => {
  const seen: unknown[] = [];
  const inst = life({
    setup() {
      seen.push(Vue.getCurrentInstance());
      return () => {
        seen.push(Vue.getCurrentInstance());
        return null;
      };
    },
  });
  treeOf(inst);
  assert.deepEqual(
    seen.map((one) => one === inst),
    [true, true],
  );
  assert.equal(Vue.getCurrentInstance(), null);
});

test('renderSlot draws the slot, and the fallback where the slot is missing or only a comment', () => {
  const part = {
    setup:
      (_: unknown, { slots }: { slots: Slots }) =>
      () =>
        Vue.renderSlot(slots, 'lead', { tone: 'warm' }, () => [Vue.h('i', 'fallback')]),
  };
  const textOf = (slots: Slots): unknown =>
    (rootOf(life(part, slots)).children as Own.VNode[])[0]?.children;
  assert.equal(textOf({ lead: (scope) => [Vue.h('b', (scope as { tone: string }).tone)] }), 'warm');
  assert.equal(textOf({}), 'fallback');
  assert.equal(textOf({ lead: () => [Vue.createVNode(Vue.Comment)] }), 'fallback');
});

test("what a page's function answers, an element of React, is a node to a package", () => {
  const { createElement } = React;
  const answer = () => createElement('b', { className: 'a' }, 'One');
  const isB = (node: unknown): boolean =>
    Own.isVNode(node) && node.type === 'b' && node.props?.class === 'a' && node.children === 'One';
  const childOf = (node: Own.VNode): unknown => (node.children as unknown[])[0];

  assert.ok(Vue.isVNode(answer()));
  assert.ok(isB(Vue.cloneVNode(answer() as unknown as Own.VNode)));
  assert.ok(isB(Vue.createVNode(answer() as unknown as Own.VNode)));
  assert.ok(isB(Vue.createBlock(answer() as unknown as Own.VNode)));
  assert.ok(isB(childOf(Vue.h('td', answer() as unknown as Own.VNode))));
  assert.ok(isB(childOf(Vue.h('td', null, answer() as unknown as Own.VNode))));
  // A component may answer with it as its whole tree, and a slot as its content.
  assert.ok(isB(rootOf(life({ render: answer }))));
  assert.ok(isB(slotsOf({ default: answer }).default?.()[0]));
});

test('names are found in a setup and in a render: its own, what it extends, the application', () => {
  const Inner = { render: () => null };
  const Shared = { render: () => null };
  const vMark = {};
  app.component('SharedPart', Shared);
  const found: unknown[] = [];
  const look = () => {
    found.push(
      Vue.resolveComponent('inner-part'),
      Vue.resolveDynamicComponent('shared-part'),
      Vue.resolveDirective('mark'),
      Vue.resolveDynamicComponent('section'),
    );
  };
  const inst = life({
    extends: { components: { InnerPart: Inner } },
    directives: { mark: vMark },
    setup() {
      look();
      return () => {
        look();
        return null;
      };
    },
  });
  treeOf(inst);
  const all = [Inner, Shared, vMark, 'section'];
  assert.equal(found.length, 8);
  for (const [i, one] of found.entries()) assert.equal(one, all[i % 4]);
});

test('withDirectives puts a directive on the node with the public instance', () => {
  const dir = { mounted: () => {} };
  const inst = life({ render: () => Vue.withDirectives(Vue.h('div'), [[dir, 5, 'top']]) });
  const [binding] = rootOf(inst).dirs ?? [];
  assert.equal(binding?.dir, dir);
  assert.equal(binding?.value, 5);
  assert.equal(binding?.arg, 'top');
  assert.equal(binding?.instance, inst.proxy);
});

test('withCtx runs a slot as the instance that wrote it', () => {
  const seen: unknown[] = [];
  let slot: () => unknown = () => null;
  const writer = life({
    render() {
      slot = Vue.withCtx(() => seen.push(Vue.getCurrentInstance())) as () => unknown;
      return null;
    },
  });
  treeOf(writer);
  treeOf(
    life({
      render() {
        slot();
        return null;
      },
    }),
  );
  assert.equal(seen[0] === writer, true);
});

test('inject works inside the application, and hasInjectionContext tells where', () => {
  app.provide('ink', 'dark');
  assert.equal(Vue.hasInjectionContext(), false);
  app.runWithContext(() => {
    assert.equal(Vue.hasInjectionContext(), true);
    assert.equal(Vue.inject('ink'), 'dark');
  });
});

test('an async component draws the loading one, then the loaded one with what it was given', async () => {
  const Late = { render: () => null };
  const Loading = { render: () => null };
  const part = Vue.defineAsyncComponent({
    loader: async () => Late as Own.Component,
    loadingComponent: Loading,
    delay: 0,
  });
  const type = part as Own.ComponentOptions;
  const inst = start(type, Own.createVNode(type, { title: 'Hint' }), {}, null, () => {});
  assert.equal(rootOf(inst).type, Loading);
  await new Promise((done) => setTimeout(done));
  const root = rootOf(inst);
  assert.equal(root.type, Late);
  assert.equal(root.props?.title, 'Hint');
});

test('a CSS module is read from the component', () => {
  let names: Record<string, string> = {};
  life({
    __cssModules: { $style: { box: 'box_x1' } },
    setup() {
      names = Vue.useCssModule();
    },
  });
  assert.deepEqual(names, { box: 'box_x1' });
});

test('after each await at the top of a setup its instance is the current one, for its hooks and effects', async () => {
  const seen: unknown[] = [];
  // As Vue's compiler writes it.
  const part = {
    async setup() {
      for (const answer of ['first', 'second']) {
        const [asked, back] = Vue.withAsyncContext(() => Promise.resolve(answer));
        const got = await asked;
        back();
        seen.push(got, Vue.getCurrentInstance(), Own.getCurrentScope());
        Vue.onMounted(() => {});
      }
      return () => null;
    },
  };
  const [one, other] = [life(part), life(part)];
  assert.equal(Vue.getCurrentInstance(), null);
  await Promise.all([one, other].map((inst) => Vue.toRaw(inst.setupState)));
  assert.deepEqual(
    seen.map((value) =>
      value === one || value === one.scope
        ? 'one'
        : value === other || value === other.scope
          ? 'other'
          : value,
    ),
    [
      'first',
      'one',
      'one',
      'first',
      'other',
      'other',
      'second',
      'one',
      'one',
      'second',
      'other',
      'other',
    ],
  );
  assert.deepEqual([one.hooks.m.length, other.hooks.m.length], [2, 2]);
  assert.equal(Vue.getCurrentInstance(), null);
  assert.equal(Own.getCurrentScope(), undefined);
});

test('a setup that catches what it awaited goes on as itself', async () => {
  let caught: unknown;
  const inst = life({
    async setup() {
      try {
        const [asked, back] = Vue.withAsyncContext(() => Promise.reject(new Error('no answer')));
        await asked;
        back();
      } catch {
        caught = Vue.getCurrentInstance();
      }
      return () => null;
    },
  });
  await Vue.toRaw(inst.setupState);
  assert.equal(caught, inst);
});
