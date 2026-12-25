import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Comment,
  type ComponentOptions,
  computed,
  createVNode,
  Fragment,
  h,
  isVNode,
  nextTick,
  type Ref,
  ref,
  shallowRef,
  Teleport,
  type VNode,
} from 'vue';
import { app } from '../../../../client/vue/instance/app.ts';
import {
  inject,
  onBeforeMount,
  onBeforeUnmount,
  onMounted,
  onUnmounted,
  onUpdated,
  provide,
  useAttrs,
  useId,
  useModel,
  useTemplateRef,
} from '../../../../client/vue/instance/hooks.ts';
import {
  call,
  current,
  drawing,
  given,
  type Instance,
  publicOf,
  type Slots,
  start,
  stop,
  treeOf,
  type Values,
} from '../../../../client/vue/instance/instance.ts';
import { watch, watchEffect } from '../../../../client/vue/instance/watch.ts';

type Setup = (props: Values, context: { emit: Instance['emit']; slots: Slots }) => unknown;
type Part = { setup?: Setup } & Values;

const typeOf = (part: Part | ((props: Values) => unknown)): ComponentOptions =>
  part as unknown as ComponentOptions;

type Around = { slots?: Slots; parent?: Instance; redraw?: () => void };

function life(
  part: Part | ((props: Values) => unknown),
  props: Values | null = null,
  { slots = {}, parent, redraw = () => {} }: Around = {},
): Instance {
  const type = typeOf(part);
  return start(type, createVNode(type, props), slots, parent ?? null, redraw);
}

const give = (inst: Instance, props: Values, slots: Slots = {}): void =>
  given(inst, createVNode(inst.type, props), slots);

function rootOf(inst: Instance): VNode {
  const tree = treeOf(inst);
  assert.ok(tree);
  return tree;
}

test('setup gives a render that reads a ref and a computed value; a change asks for one redraw', async () => {
  const count = ref(1);
  const seen: number[] = [];
  let redraws = 0;
  const inst = life(
    {
      setup() {
        const twice = computed(() => count.value * 2);
        watch(count, (now) => seen.push(now));
        return () => h('p', `${count.value} ${twice.value}`);
      },
    },
    null,
    {
      redraw: () => {
        // Watchers that wait run before the draw.
        assert.deepEqual(seen, [3]);
        redraws += 1;
      },
    },
  );
  assert.equal(rootOf(inst).children, '1 2');

  count.value = 2;
  count.value = 3;
  assert.equal(redraws, 0);
  await nextTick();
  assert.equal(redraws, 1);
  assert.equal(rootOf(inst).children, '3 6');
});

test('a render that setup puts on its instance draws the component, as in Vue', () => {
  const label = ref('Save');
  const inst = life({
    setup() {
      const own = current() as unknown as { render: () => unknown };
      own.render = () => h('button', label.value);
      return { label };
    },
  });
  assert.equal(rootOf(inst).type, 'button');
  assert.equal(rootOf(inst).children, 'Save');
});

test('a computed value that comes out the same asks for no redraw', async () => {
  const count = ref(1);
  let redraws = 0;
  const inst = life(
    {
      setup() {
        const isMany = computed(() => count.value > 5);
        return () => h('p', String(isMany.value));
      },
    },
    null,
    { redraw: () => redraws++ },
  );
  treeOf(inst);
  count.value = 2;
  await nextTick();
  assert.equal(redraws, 0);
  count.value = 6;
  await nextTick();
  assert.equal(redraws, 1);
});

test('bindings of a setup reach the render option without their refs', () => {
  const inst = life({
    setup: () => ({ label: ref('Save') }),
    render(this: Values) {
      return h('b', this.label as string);
    },
  });
  assert.equal(rootOf(inst).children, 'Save');
});

test('a prop given later reaches a watcher and a computed value, and asks for no redraw', async () => {
  const seen: unknown[] = [];
  let redraws = 0;
  const inst = life(
    {
      props: { size: Number },
      setup(props) {
        const next = computed(() => (props.size as number) + 1);
        watch(
          () => props.size,
          (now) => seen.push(now),
        );
        return () => h('p', String(next.value));
      },
    },
    { size: 1 },
    { redraw: () => redraws++ },
  );
  assert.equal(rootOf(inst).children, '2');
  give(inst, { size: 4 });
  assert.equal(rootOf(inst).children, '5');
  await nextTick();
  assert.deepEqual(seen, [4]);
  assert.equal(redraws, 0);
});

test('the watchers of a component given new props run before it draws', () => {
  const drawn: string[] = [];
  let redraws = 0;
  const inst = life(
    {
      props: { open: Boolean },
      setup(props) {
        // As a layer does that stays until its leaving is done.
        const wasOpen = ref(false);
        const seen = ref(0);
        watch(
          () => props.open,
          () => {
            wasOpen.value = true;
          },
        );
        watchEffect(() => {
          seen.value = wasOpen.value ? 1 : 0;
        });
        return () => {
          drawn.push(`${props.open || wasOpen.value} ${seen.value}`);
          return h('p');
        };
      },
    },
    { open: true },
    { redraw: () => redraws++ },
  );
  rootOf(inst);
  give(inst, { open: false });
  rootOf(inst);
  assert.deepEqual(drawn, ['true 0', 'true 1']);
  assert.equal(redraws, 0);
});

test('a watcher that runs before the draw finds the element the component has', () => {
  const found: unknown[] = [];
  const inst = life(
    {
      props: { open: Boolean },
      setup(props) {
        const self = current();
        watch(
          () => props.open,
          () => found.push(self?.proxy.$el),
        );
        return () => h('p');
      },
    },
    { open: true },
  );
  rootOf(inst);
  const el = { tag: 'p' } as unknown as VNode['el'];
  inst.vnode.el = el;
  give(inst, { open: false });
  assert.deepEqual(found, [el]);
});

test('slots stay one object, with the functions of the last draw', () => {
  let held: Slots = {};
  const inst = life(
    {
      setup(_, { slots }) {
        held = slots;
        return () => h('div', slots.default?.('x'));
      },
    },
    null,
    { slots: { default: (scope) => [h('i', `one ${scope}`)], lead: () => [] } },
  );
  const textOf = (tree: VNode): unknown => (tree.children as VNode[])[0]?.children;
  assert.equal(textOf(rootOf(inst)), 'one x');
  give(inst, {}, { default: (scope) => [h('i', `two ${scope}`)] });
  assert.equal(textOf(rootOf(inst)), 'two x');
  assert.equal(held, inst.slots);
  assert.deepEqual(Object.keys(held), ['default']);
});

test('provide and inject work over two levels and from the application', () => {
  app.provide('shelf', 'app');
  const found: unknown[] = [];
  const top = life({
    setup() {
      provide('tone', 'warm');
      // What a component provides is for those below it.
      found.push(inject('tone', 'none'));
    },
  });
  const middle = life({ setup: () => {} }, null, { parent: top });
  life(
    {
      setup() {
        found.push(
          inject('tone'),
          inject('shelf'),
          inject('size', () => 'made', true),
        );
      },
    },
    null,
    { parent: middle },
  );
  assert.deepEqual(found, ['none', 'warm', 'app', 'made']);
  assert.equal(middle.provides, top.provides);
  assert.equal(middle.root, top);
});

test('what is not declared falls on the root, joined with its own', () => {
  const inst = life(
    { props: ['tone'], render: () => h('div', { class: 'box', id: 'own' }) },
    { tone: 'warm', class: 'wide', title: 'Hint' },
  );
  assert.deepEqual(rootOf(inst).props, { class: 'box wide', id: 'own', title: 'Hint' });

  give(inst, { class: 'thin' });
  assert.deepEqual(rootOf(inst).props, { class: 'box thin', id: 'own' });
});

test('nothing falls with inheritAttrs false, its own or from what it extends', () => {
  const Base = { inheritAttrs: false };
  const render = () => h('div', useAttrs().title as string);
  for (const part of [
    { inheritAttrs: false, render },
    { extends: Base, render },
  ]) {
    const root = rootOf(life(part, { title: 'Hint' }));
    assert.equal(root.props, null);
    assert.equal(root.children, 'Hint');
  }
});

test('the listener of a declared model does not fall', () => {
  const inst = life(
    { props: ['open'], render: () => h('div') },
    { 'onUpdate:open': () => {}, 'onUpdate:size': () => {} },
  );
  assert.deepEqual(Object.keys(rootOf(inst).props ?? {}), ['onUpdate:size']);
});

test('the only child of a list is a root where the compiler says so, as in Vue', () => {
  const drawn = (flag: number) => () =>
    createVNode(Fragment, null, [createVNode(Comment), h('p')], flag);
  const propsIn = (render: () => unknown): unknown =>
    (rootOf(life({ render }, { id: 'a' })).children as VNode[])[1]?.props;
  assert.deepEqual(propsIn(drawn(2048 | 64)), { id: 'a' });
  assert.equal(propsIn(drawn(64)), null);
  assert.equal(
    propsIn(() => [h('p'), h('p')]),
    null,
  );
});

test("the editor's mark reaches the first element under a root that takes no attributes", () => {
  const given = { 'data-ks': 'a:1', class: 'own' };
  const box = () => h('div', { class: 'box' });
  const first = (tree: VNode): VNode => {
    const child: unknown = Array.isArray(tree.children) && tree.children.find((one) => one);
    return isVNode(child) && typeof child.type !== 'string' ? first(child) : (child as VNode);
  };
  const roots = [
    () => h(Teleport, { to: 'body' }, [box()]),
    () => [null, [box()], h('p')],
    () => h(Teleport, { to: 'body' }, [h(Fragment, [box()])]),
  ];
  for (const root of roots) {
    // As in Vue, nothing else falls.
    assert.deepEqual(first(rootOf(life({ setup: () => root }, given))).props, {
      class: 'box',
      'data-ks': 'a:1',
    });
  }
});

test('directives and the transition of the component move to its root', () => {
  const inst = life({ render: () => h('div') });
  const vnode = createVNode(inst.type);
  const binding = { dir: {}, instance: null, value: 1, oldValue: null, modifiers: {} };
  const transition = { mode: 'default' } as unknown as NonNullable<VNode['transition']>;
  vnode.dirs = [binding];
  vnode.transition = transition;
  given(inst, vnode, {});
  const root = rootOf(inst);
  assert.deepEqual(root.dirs, [binding]);
  assert.equal(root.transition, transition);
});

test('a function component gets everything; only class, style and listeners fall', () => {
  const onClick = () => {};
  const inst = life((props) => h('a', String(props.label)), { label: 'Go', class: 'x', onClick });
  const root = rootOf(inst);
  assert.equal(root.children, 'Go');
  assert.deepEqual(root.props, { class: 'x', onClick });

  give(inst, { label: 'Stop' });
  assert.equal(rootOf(inst).children, 'Stop');
});

test('a node knows the instance whose render made it', () => {
  let seen: unknown[] = [];
  const inst: Instance = life({
    render() {
      seen = [current(), drawing()];
      return h('div', { ref: 'box' });
    },
  });
  const { ref: made } = rootOf(inst) as unknown as { ref: { i: Instance } };
  assert.deepEqual(
    seen.map((one) => one === inst),
    [true, true],
  );
  assert.equal(made.i, inst);
  assert.equal(current(), null);
});

test('hooks run in the order they were given, with their instance as the current one', () => {
  const log: string[] = [];
  const note = (name: string) => () => {
    log.push(`${name} ${current() === inst}`);
  };
  const inst: Instance = life({
    setup() {
      onMounted(note('mounted'));
      onBeforeMount(note('beforeMount'));
      onUpdated(note('updated'));
      onBeforeUnmount(note('beforeUnmount'));
      onUnmounted(note('unmounted'));
      return () => null;
    },
    mounted: note('mounted option'),
  });
  call(inst, 'bm');
  assert.equal(treeOf(inst), null);
  for (const hook of ['m', 'u', 'bum'] as const) call(inst, hook);
  stop(inst);
  call(inst, 'um');
  assert.deepEqual(log, [
    'beforeMount true',
    'mounted true',
    'mounted option true',
    'updated true',
    'beforeUnmount true',
    'unmounted true',
  ]);
});

test('watchers of a setup and of a hook end with the instance', async () => {
  const count = ref(0);
  const seen: string[] = [];
  const inst = life({
    setup() {
      watch(count, () => seen.push('setup'));
      onMounted(() => {
        watch(count, () => seen.push('hook'));
      });
    },
  });
  call(inst, 'm');
  count.value += 1;
  await nextTick();
  assert.deepEqual(seen, ['setup', 'hook']);
  stop(inst);
  count.value += 1;
  await nextTick();
  assert.equal(seen.length, 2);
});

test('an error of a watcher goes to the application and the component still draws', (t) => {
  const said = t.mock.method(console, 'error', () => {});
  const inst = life({
    setup() {
      const fails = (): never => {
        throw new Error('no options');
      };
      watch(() => 0, fails, { immediate: true });
      watch(() => 0, fails, { immediate: true, flush: 'post' });
      watchEffect(fails);
      return () => h('p');
    },
  });
  assert.equal(rootOf(inst).type, 'p');
  assert.equal(said.mock.callCount(), 3);
  stop(inst);
});

test('an event reaches its listeners: any spelling, a list, once, a model with modifiers', () => {
  const heard: unknown[] = [];
  const inst = life(
    { render: () => null },
    {
      onRowPick: [(row: unknown) => heard.push(`a${row}`), (row: unknown) => heard.push(`b${row}`)],
      onCloseOnce: () => heard.push('closed'),
      'onUpdate:modelValue': (value: unknown) => heard.push(value),
      modelModifiers: { trim: true, number: true },
    },
  );
  inst.emit('row-pick', 1);
  inst.emit('close');
  inst.emit('close');
  inst.emit('update:modelValue', ' 12 ');
  assert.deepEqual(heard, ['a1', 'b1', 'closed', 12]);
});

test('a ref to a component holds what it exposed, and its proxy where it exposed nothing', () => {
  const open = ref(false);
  const shown = life({
    setup: (_, context) => {
      (context as unknown as { expose(given: Values): void }).expose({ open });
      return () => null;
    },
  });
  const held = publicOf(shown) as Values;
  assert.equal(held.open, false);
  assert.equal(held.$props, shown.props);
  assert.equal(held.refs, undefined);
  assert.equal(publicOf(shown), held);
  // A ref that keeps it asks for what is under it: nothing, or its refs would come out bare.
  assert.equal((ref(held).value as Values).open, false);

  const bare = life({ render: () => null });
  assert.equal(publicOf(bare), bare.proxy);
  // How a package reaches the state of a component it holds a ref to.
  assert.equal((bare.proxy as unknown as Values)._, bare);
});

test('a template reads the CSS modules of its component by name, after its own state', () => {
  const inst = life({
    __cssModules: { $style: { box: 'box_x1' }, look: { box: 'box_x2' }, tone: { box: 'box_x3' } },
    setup: () => ({ tone: 'calm' }),
    render: () => null,
  });
  const self = inst.proxy as unknown as Values;
  assert.deepEqual(self.$style, { box: 'box_x1' });
  assert.deepEqual(self.look, { box: 'box_x2' });
  assert.equal(self.tone, 'calm');
  assert.ok('$style' in self);
  assert.ok(!('$other' in self));
});

test('a model keeps its own value until a parent binds it', () => {
  const sent: unknown[] = [];
  let model: Ref<unknown> = shallowRef();
  const part = {
    props: ['size'],
    setup(props: Values) {
      model = useModel(props, 'size');
      return () => null;
    },
  };
  life(part, { size: 1 });
  model.value = 2;
  assert.equal(model.value, 2);

  const listener = (value: unknown) => sent.push(value);
  const bound = life(part, { size: 1, 'onUpdate:size': listener });
  model.value = 2;
  assert.equal(model.value, 1);
  give(bound, { size: 2, 'onUpdate:size': listener });
  assert.equal(model.value, 2);
  assert.deepEqual(sent, [2]);
});

test('a template ref is filled through the refs, and each id is its own', () => {
  let box: Ref<unknown> = shallowRef();
  const ids: string[] = [];
  const inst = life({
    setup() {
      box = useTemplateRef('box');
      ids.push(useId(), useId());
    },
  });
  inst.refs.box = 'element';
  assert.equal(box.value, 'element');
  assert.notEqual(ids[0], ids[1]);
});

test('redraws that never end are stopped with an error that names the component', async (t) => {
  const error = t.mock.method(console, 'error', () => {});
  const count = ref(0);
  let redraws = 0;
  const inst: Instance = life({ name: 'Restless', render: () => h('p', count.value) }, null, {
    redraw: () => {
      redraws += 1;
      treeOf(inst);
      count.value += 1;
    },
  });
  treeOf(inst);
  count.value += 1;
  await nextTick();
  assert.equal(redraws, 100);
  assert.match(String(error.mock.calls[0]?.arguments[0]), /Restless/);
});
