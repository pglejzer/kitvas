// What the facts page reads of a package's modules, over invented modules. The real Vue comes in as
// the last module, as the page gives it.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { App } from 'vue';
import * as vue from 'vue';
import { factsOf } from '../../../client/starters/vue-facts.ts';

type Exports = Record<string, unknown>;

/** The page's root and body, as far as a plugin marks them. */
const page = {
  documentElement: { attributes: [{ name: 'lang', value: 'en' }] },
  body: { attributes: [] },
};
Object.assign(globalThis, { document: page });

const facts = (...modules: { from: string; exports: Exports }[]) =>
  factsOf([...modules, { from: 'vue', exports: vue }]);
const read = (exports: Exports) => facts({ from: 'tiny', exports });
const names = (exports: Exports): string[] => read(exports).components.map((one) => one.name);

const setup = (): null => null;

const plugin = (install: (app: App) => void) => ({ install });

test('a component is an object with what Vue renders from, or a marked function', () => {
  assert.deepEqual(
    names({
      BySetup: { setup },
      ByRender: { render: setup },
      ByTemplate: { template: '<b/>' },
      ByName: { __name: 'ByName' },
      ByProps: { name: 'ByProps', props: ['tone'] },
      ByExtends: { extends: { setup } },
      ByMixins: { mixins: [{ render: setup }] },
      ByFunction: Object.assign(() => null, { props: ['tone'] }),
      ByDisplayName: Object.assign(() => null, { displayName: 'ByDisplayName' }),
    }),
    [
      'BySetup',
      'ByRender',
      'ByTemplate',
      'ByName',
      'ByProps',
      'ByExtends',
      'ByMixins',
      'ByFunction',
      'ByDisplayName',
    ],
  );
});

test('a list, a vnode, data and a plain function are no component', () => {
  const found = read({
    List: [{ setup }],
    Node: vue.h('div'),
    Data: { tone: 'quiet' },
    Helper: () => null,
    thing: Object.assign(() => null, { props: [] }),
    OnlyPlugin: plugin(() => {}),
  });

  assert.deepEqual(found, { components: [], plugins: [], calls: [], skipped: [] });
});

test('a plain object of prop rules is no component, whatever its keys', () => {
  const found = read({
    tinyProps: {
      name: { type: String },
      template: String,
      render: [Boolean, String],
      props: { default: null },
      setup: null,
      label: {},
    },
  });

  assert.deepEqual(found, { components: [], plugins: [], calls: [], skipped: [] });
});

test('a name is the capital export name, else the component own name in capital form', () => {
  assert.deepEqual(
    names({
      Named: { name: 'other-name', setup },
      lower: { name: 'tiny-card', setup },
      compiled: { __name: 'tinyRow', setup },
      default: { name: 'tiny-list', setup },
    }),
    ['Named', 'TinyCard', 'TinyRow', 'TinyList'],
  );
});

test('a component keeps the name its module exports it under, default and lower case too', () => {
  const found = facts(
    { from: 'tiny/card', exports: { default: { name: 'tiny-card', setup } } },
    { from: 'tiny/row', exports: { row: { name: 'tiny-row', setup } } },
  );

  assert.deepEqual(
    found.components.map(({ name, from, exported }) => [name, from, exported]),
    [
      ['TinyCard', 'tiny/card', 'default'],
      ['TinyRow', 'tiny/row', 'row'],
    ],
  );
});

test('a default export takes the name its module was given, before its own', () => {
  const exports = { default: { name: 'Inner', render: setup } };
  const from = 'C:/shop/src/ui/Tile.vue';
  const modules = [
    { from, exports },
    { from: 'vue', exports: vue },
  ];
  const { components } = factsOf(modules, { [from]: 'Tile' });
  assert.deepEqual(
    components.map((one) => one.name),
    ['Tile'],
  );
});

test('a base that draws nothing and that another component extends is left out with why', () => {
  const root = { name: 'Root', props: ['size'] };
  const base = { name: 'BaseCard', extends: root, props: ['tone'] };
  const drawn = { name: 'BaseRow', render: setup };
  // What nothing extends may be for a parent that reads it.
  const item = { name: 'Item', props: ['label'] };
  const found = facts(
    { from: 'tiny/base', exports: { Root: root, BaseCard: base, BaseRow: drawn, Item: item } },
    { from: 'tiny', exports: { Card: { extends: base, render: setup }, Row: { mixins: [drawn] } } },
  );
  assert.deepEqual(
    found.components.map((one) => one.name),
    ['BaseRow', 'Item', 'Card', 'Row'],
  );
  const why = 'it draws nothing itself: other components extend it';
  assert.deepEqual(found.skipped, [
    { name: 'Root', why },
    { name: 'BaseCard', why },
  ]);
});

test('a component with no name is left out with why', () => {
  assert.deepEqual(read({ default: { setup } }).skipped, [
    { name: 'default', why: 'it has no name' },
  ]);
});

test('a component counts once, under the first module, and a named export names a default one', () => {
  const card = { name: 'tiny-card', setup };
  const found = facts(
    { from: 'tiny', exports: { default: card, TinyTile: card } },
    { from: 'tiny/card', exports: { TinyCard: card } },
  );

  assert.deepEqual(
    found.components.map(({ name, from }) => [name, from]),
    [['TinyTile', 'tiny']],
  );
});

test('a second component of a name is left out with why', () => {
  const found = facts(
    { from: 'tiny', exports: { TinyCard: { setup } } },
    { from: 'tiny/other', exports: { TinyCard: { setup } } },
  );

  assert.equal(found.components.length, 1);
  assert.deepEqual(found.skipped, [
    { name: 'TinyCard', why: 'another component of this name comes before tiny/other' },
  ]);
});

test('a name with a leading underscore and what Vue itself exports are left out', () => {
  assert.deepEqual(
    names({
      _Inner: { setup },
      Transition: vue.Transition,
      TinyFade: { name: 'TinyFade', setup },
    }),
    ['TinyFade'],
  );
});

test('props are every declared one, and defaults the plain values', () => {
  const [card] = read({
    TinyCard: {
      extends: { props: { tone: { type: String, default: 'base' } } },
      mixins: [{ props: ['extra'] }],
      props: {
        tone: { type: String, default: 'quiet' },
        size: { type: Number, default: 2 },
        endless: { type: Number, default: Number.POSITIVE_INFINITY },
        open: Boolean,
        flat: { type: [Boolean, String] },
        loud: { type: Boolean, default: true },
        items: { type: Array, default: () => [] },
        label: String,
        any: null,
      },
      setup,
    },
  }).components;

  assert.deepEqual(
    card?.props.map((prop) => prop.name),
    ['tone', 'extra', 'size', 'endless', 'open', 'flat', 'loud', 'items', 'label', 'any'],
  );
  assert.deepEqual(card?.defaults, {
    tone: 'quiet',
    size: 2,
    open: false,
    flat: false,
    loud: true,
  });
});

/** A function whose text is `text`, as a bundler left it. */
const coded = (text: string) => Object.assign(() => null, { toString: () => text });

test('slots are those the code draws by a name written out, each once, in its bases too, and `*` where it hands them on', () => {
  const [card, row, tag, wrap, field, list, held, group, item] = read({
    TinyCard: {
      extends: { render: coded('h("p", this.$slots.base())') },
      mixins: [{ setup: coded('() => slots?.mixed?.()') }],
      setup: coded("(p, { slots }) => () => [slots.icon?.(), slots['add-icon'], slots.default()]"),
      render: coded(
        [
          '_ctx.$slots.menu ? _renderSlot(_ctx.$slots, "menu", { a: 1 }) : null',
          '(0, vue.renderSlot)(_ctx.$slots, "foot")',
          "renderSlot$1($slots, 'head', {}, () => [])",
          'renderSlot(_ctx.$slots, "default")',
        ].join('\n'),
      ),
    },
    TinyRow: {
      render: coded(
        'renderSlot(_ctx.$slots, "cell-" + name); $slots[name]; slots["cell-" + name]; mySlots.other',
      ),
    },
    TinyTag: Object.assign(coded('(props, { slots }) => slots.mark()'), { props: [] }),
    TinyWrap: { setup: coded('(p, { attrs, slots }) => () => h(Inner, attrs, slots)') },
    TinyField: { setup: coded('(p) => { const slots = useSlots(); return () => h("input") }') },
    // What it holds is for the parent that reads it.
    TinyList: { render: coded('function render() { return null; }') },
    TinyHeld: { setup: coded('function setup(p, ctx) { return own._setup(p, ctx); }') },
    // Its render hands the whole instance on; a function called on the instance is given no slots.
    TinyGroup: {
      setup: coded('function setup(p) { return { drawn: make.call(this, p) }; }'),
      render: coded('render() { return h("div", flatten(getSlot(this)), 2); }'),
    },
    TinyItem: { name: 'TinyItem', props: { label: String } },
  }).components;

  assert.deepEqual(card?.slots.toSorted(), [
    'add-icon',
    'base',
    'default',
    'foot',
    'head',
    'icon',
    'menu',
    'mixed',
  ]);
  assert.deepEqual(row?.slots, ['*']);
  assert.deepEqual(tag?.slots, ['mark']);
  assert.deepEqual([wrap?.slots, field?.slots, list?.slots], [['*'], [], ['default']]);
  assert.deepEqual([held?.slots, group?.slots, item?.slots], [['*'], ['*'], ['default']]);
});

test('a slot a computed value or a method reads by its name is one it draws, and only the drawing code gives `*`', () => {
  const [tabs, steps, bare] = read({
    TinyTabs: {
      extends: { computed: { first: { get: coded('get() { return this.$slots.first(); }') } } },
      mixins: [{ methods: { drawEnd: coded("drawEnd() { return this.$slots['tab-end']; }") } }],
      computed: { tabs: coded('tabs() { return this.$slots.default().filter(isTab); }') },
      methods: { all: coded('all() { return collect(this.$slots, this); }') },
      render: coded('render() { return h("div", this.tabs); }'),
    },
    TinySteps: {
      methods: { pass: coded('pass() { return collect(this.$slots); }') },
      render: coded('render() { return h("ol", this.items); }'),
    },
    // Its render draws nothing, whatever a method of it reads.
    TinyBare: {
      methods: { mark: coded('mark() { return this.$slots.mark; }') },
      render: coded('function render() { return null; }'),
    },
  }).components;

  assert.deepEqual(tabs?.slots.toSorted(), ['default', 'first', 'tab-end']);
  assert.deepEqual(steps?.slots, []);
  assert.deepEqual(bare?.slots.toSorted(), ['default', 'mark']);
});

// Failed as no slot at all: a helper of the package reads them off the instance Vue draws.
test('a component whose code names no content is drawn once, and the slots it asks for are its own', () => {
  const content = (name: string) => {
    const slots = vue.getCurrentInstance()?.slots;
    return () => slots?.[name]?.() ?? slots?.[name === 'tinyMark' ? 'tiny-mark' : name]?.();
  };
  const found = read({
    TinyFold: { setup: () => content('default') },
    TinyMenu: {
      setup() {
        const draw = content('tinyMark');
        return () => vue.h('div', [vue.h({ render: () => vue.h('ul', draw()) })]);
      },
    },
    TinyPlain: { setup: () => () => vue.h('input') },
    TinyTag: Object.assign(() => vue.h('b', content('default')()), { props: [] }),
    // It stands only in its host: it asks for its content, then throws.
    TinyItem: {
      setup() {
        content('default')();
        const host = vue.inject('host') as { open: boolean };
        return () => (host.open ? 'open' : 'closed');
      },
    },
    TinyThemed: {
      setup: () => (vue.inject('tiny') as { draw: typeof content }).draw('default'),
    },
    createTiny: () => plugin((app) => app.provide('tiny', { draw: content })),
  }).components;
  const slots = Object.fromEntries(found.map((one) => [one.name, one.slots]));
  assert.deepEqual(slots, {
    TinyFold: ['default'],
    TinyMenu: ['tinyMark'],
    TinyPlain: [],
    TinyTag: ['default'],
    TinyItem: ['default'],
    TinyThemed: ['default'],
  });
});

test('every prop is kept with its run-time types, and the names of those a base or a mixin declares', () => {
  const [field, plain] = read({
    TinyField: {
      extends: {
        extends: { props: { name: String, size: { type: Number } } },
        props: { modelValue: null, name: { type: [String, Number], required: true } },
      },
      mixins: [{ props: { open: Boolean, day: Date } }, { props: ['extra'] }],
      props: { label: String },
      setup,
    },
    TinyPlain: { props: { label: String }, setup },
  }).components;

  assert.deepEqual(field?.inherited, ['name', 'size', 'modelValue', 'open', 'day', 'extra']);
  assert.deepEqual(field?.props, [
    { name: 'name', types: ['String', 'Number'], required: true },
    { name: 'size', types: ['Number'], required: false },
    { name: 'modelValue', types: [''], required: false },
    { name: 'open', types: ['Boolean'], required: false },
    { name: 'day', types: ['Date'], required: false },
    { name: 'extra', types: [''], required: false },
    { name: 'label', types: ['String'], required: false },
  ]);
  assert.deepEqual(plain?.inherited, []);
});

test('events are every declared one, a list or an object of them, in its bases too', () => {
  const [card, row, tag] = read({
    TinyCard: {
      extends: { emits: ['hide'] },
      mixins: [{ emits: { 'row-click': null } }],
      emits: { 'update:open': (open: unknown) => typeof open === 'boolean', hide: null },
      setup,
    },
    TinyRow: { setup },
    TinyTag: Object.assign(() => null, { props: [], emits: ['pick'] }),
  }).components;

  assert.deepEqual(card?.events, ['hide', 'row-click', 'update:open']);
  assert.deepEqual(row?.events, []);
  assert.deepEqual(tag?.events, ['pick']);
});

test('a plugin an application must install provides, sets a global property or adds a mixin', () => {
  const found = read({
    provides: plugin((app) => app.provide('key', 1)),
    providesSymbol: plugin((app) => app.provide(Symbol('key'), 1)),
    // Read straight off the application, as an install that guards against a second one does.
    looks: plugin((app) => {
      const { provides } = (app as unknown as { _context: { provides: object } })._context;
      if (!('key' in provides)) app.provide('key', 1);
    }),
    sets: plugin((app) => {
      app.config.globalProperties.$tiny = {};
    }),
    mixes: plugin((app) => app.mixin({})),
    registers: plugin((app) => {
      app.component('TinyCard', { setup });
      app.directive('tiny', {});
    }),
  });

  assert.deepEqual(
    found.plugins.map((one) => one.exported),
    ['provides', 'providesSymbol', 'looks', 'sets', 'mixes'],
  );
  assert.deepEqual(found.skipped, []);
});

// Failed while such a plugin was taken for one that does nothing: no component had its look.
test('a plugin that only marks the page is one an application must install, and the marks are told', () => {
  const found = read({
    marks: plugin(() => {
      const mode = { name: 'mode', value: 'md' };
      page.documentElement.attributes = [{ name: 'lang', value: 'en' }, mode];
    }),
  });
  page.documentElement.attributes = [{ name: 'lang', value: 'en' }];

  assert.deepEqual(found.plugins, [{ from: 'tiny', exported: 'marks', make: false }]);
  assert.deepEqual(found.shell, { html: { mode: 'md' }, body: {} });
});

test('a create or make function that gives a plugin is one; another function is not called', () => {
  let called = 0;
  const found = read({
    createTiny: () => plugin((app) => app.provide('key', 1)),
    makeTiny: () => plugin((app) => app.provide('key', 2)),
    createText: () => 'text',
    other: () => {
      called += 1;
      return plugin((app) => app.provide('key', 3));
    },
  });

  assert.deepEqual(found.plugins, [
    { from: 'tiny', exported: 'createTiny', make: true },
    { from: 'tiny', exported: 'makeTiny', make: true },
  ]);
  assert.equal(called, 0);
});

test('a call that throws leaves the plugin out, with the first line of why', () => {
  const found = read({
    createTiny: () => {
      throw new Error('a theme is required\n    at createTiny');
    },
    broken: plugin(() => {
      throw new Error('no options');
    }),
  });

  assert.deepEqual(found.plugins, []);
  assert.deepEqual(found.skipped, [
    { name: 'createTiny', why: 'a theme is required' },
    { name: 'broken', why: 'no options' },
  ]);
});

test('one plugin counts once, and only the outer of two that install each other stays', () => {
  const inner = plugin((app) => app.provide('key', 1));
  const outer = plugin((app) => app.use(inner));
  const found = facts(
    { from: 'tiny', exports: { inner, outer } },
    { from: 'tiny/again', exports: { outer } },
  );

  assert.deepEqual(found.plugins, [{ from: 'tiny', exported: 'outer', make: false }]);
});

test('a second plugin of a name, as another build of the package has, is left out with why', () => {
  const createTiny = () => plugin((app) => app.provide('key', 1));
  const again = () => plugin((app) => app.provide('key', 1));
  const found = facts(
    { from: 'tiny', exports: { createTiny } },
    { from: 'tiny/elements', exports: { createTiny: again } },
  );

  assert.deepEqual(found.plugins, [{ from: 'tiny', exported: 'createTiny', make: true }]);
  assert.deepEqual(found.skipped, [
    { name: 'createTiny', why: 'another plugin of this name comes before tiny/elements' },
  ]);
});

test('a person calls each composable, and a function a plugin puts on the application, each once', () => {
  const useTiny = Object.assign(() => null, { props: [] });
  const tell = (): null => null;
  const ask = Object.assign(() => null, {
    install(app: App): void {
      app.config.globalProperties.$ask = ask;
    },
  });
  const TinyTag = Object.assign(() => null, { props: ['tone'] });
  const useOther = (): null => null;
  const found = facts(
    {
      from: 'tiny',
      exports: {
        useTiny,
        useId: vue.useId,
        useful: () => null,
        tell,
        ask,
        TinyTag,
        createTiny: () =>
          plugin((app) => {
            Object.assign(app.config.globalProperties, { $tell: tell, $tag: TinyTag, $own: setup });
          }),
        // Beside the others in the package, and on no application.
        format: () => 'text',
      },
    },
    { from: 'tiny/more', exports: { useTiny: () => null, again: tell, useOther, default: ask } },
  );

  assert.deepEqual(found.calls, [
    { from: 'tiny', exported: 'useTiny', kind: 'hook' },
    { from: 'tiny', exported: 'tell', kind: 'function' },
    { from: 'tiny', exported: 'ask', kind: 'function' },
    { from: 'tiny/more', exported: 'useOther', kind: 'hook' },
  ]);
});

test('a component that only registers itself is a component and no plugin', () => {
  const card = {
    name: 'TinyCard',
    setup,
    install(app: App): void {
      app.component('TinyCard', card);
    },
  };
  const found = read({ TinyCard: card });

  assert.equal(found.components.length, 1);
  assert.deepEqual(found.plugins, []);
});
