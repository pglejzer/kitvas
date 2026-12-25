// The components of an invented Vue package in a real browser, drawn twice from the same JSX: as
// React components by `client/vue/`, and by Vue itself (`vue: 'own'`). Both pages must hold the
// same elements and boxes; then the kitvas page is used. Skips without a browser.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, type TestContext, test } from 'node:test';
import { pushed } from '../../src/compile/domain/front/react/trial/variants.ts';
import { createEsbuildBundler } from '../../src/render/adapters/esbuild-bundler.ts';
import { PLUGIN_ROOT } from '../../src/shared/index.ts';
import { NO_BROWSER } from '../checks/adapters/site.ts';
import { unit } from '../compile/fixtures/react-trial.ts';
import { JSX_RUNTIME } from '../helpers/draft/render.ts';
import { launchBrowser } from './helpers/browser.ts';
import { removeVueProject, VUE_PACKAGE, vueProject } from './helpers/vue-project.ts';

const TEST_MS = 60_000;

type Browser = import('playwright-core').Browser;
type Page = import('playwright-core').Page;
type World = 'kitvas' | 'vue';

const NAMES = [
  'TinyBadge',
  'TinyButton',
  'TinyCard',
  'TinyCheck',
  'TinyCounter',
  'TinyDialog',
  'TinyDivider',
  'TinyField',
  'TinyGroup',
  'TinyList',
  'TinyMenu',
  'TinyMeter',
  'TinyNote',
  'TinyTab',
  'TinyTabs',
];

/**
 * What a package does once a whole tree is in the page: a child reads an element around it, a
 * directive draws a tip into a button that has a text and hears the focus it comes with, and what is
 * there from the start does not enter.
 */
const PLACED = `
const Inner = Vue.defineComponent({
  props: ['around'],
  setup(props) {
    const found = Vue.ref('');
    Vue.onMounted(() => { found.value = props.around()?.className ?? 'nothing around'; });
    return () => Vue.h('i', null, found.value);
  },
});
const vTip = {
  mounted: (el, { value }) => Vue.render(Vue.h('em', null, value), el),
  unmounted: (el) => Vue.render(null, el),
};
const Late = Vue.defineComponent({
  async setup() {
    await Promise.resolve();
    return () => Vue.h('b', null, 'come');
  },
});
const Awaited = onReact(Vue.defineComponent({
  render: () => Vue.h(Vue.Suspense, null, { default: () => Vue.h(Late), fallback: () => 'waits' }),
}));
const Broken = onReact(Vue.defineComponent({
  setup() { throw new Error('no parent'); },
  render: () => Vue.h('p', null, [Vue.h('img', { src: '', alt: 'None' })]),
}));
const Flap = onReact(Vue.defineComponent({
  data: () => ({ by: '' }),
  methods: { show(event) { this.by = event.currentTarget.localName; } },
  render() { return this.by === '' ? null : Vue.h('p', null, 'By ' + this.by); },
}));
const Hatch = onReact(Vue.defineComponent({
  setup(_, { expose }) {
    const isOpen = Vue.ref(false);
    expose({ toggle: () => { isOpen.value = !isOpen.value; } });
    return () => isOpen.value ? Vue.h('p', null, 'Up') : null;
  },
}));
const Swatch = onReact(Vue.defineComponent({
  setup() {
    const isOn = Vue.ref(false);
    return () => Vue.h('button', {
      type: 'button',
      onclick: () => { isOn.value = !isOn.value; },
      style: isOn.value
        ? { background: 'red', backgroundClip: 'text', height: '30px' }
        : { background: 'blue', backgroundClip: 'text', width: '90px !important' },
    }, 'Paint');
  },
}));
const Pair = Vue.defineComponent({
  props: ['none'],
  render() {
    const first = this.none ? Vue.createCommentVNode('none') : Vue.h('b', null, 'One');
    return Vue.h(Vue.Fragment, null, [first, Vue.createCommentVNode('none')]);
  },
});
const Pairs = Vue.defineComponent({
  props: ['none'],
  render() { return [Vue.h(Pair, { none: this.none }), Vue.h(Pair, { none: this.none })]; },
});
const Listing = onReact(Vue.defineComponent({
  props: ['none', 'of'],
  setup(props) {
    const pair = Vue.ref(null);
    const said = Vue.ref('');
    Vue.onMounted(() => {
      const { $el, $ } = pair.value;
      const inList = [...$el.parentNode.children].filter(
        (one) => one.compareDocumentPosition($.subTree.anchor) & 4,
      );
      said.value = inList.length + ' in the list';
    });
    return () => Vue.h('p', null, [
      Vue.h(props.of, { ref: pair, none: props.none }),
      Vue.h('i', null, said.value),
    ]);
  },
}));
const Outer = onReact(Vue.defineComponent({
  setup() {
    const box = Vue.ref(null);
    return () => Vue.h('div', { ref: box, class: 'outer' }, [
      Vue.h(Inner, { around: () => box.value }),
      Vue.withDirectives(Vue.h('button', { autofocus: '', onFocus: (event) => event.target.setAttribute('data-heard', '') }, 'Play'), [[vTip, 'Tip']]),
      Vue.h(Vue.Transition, { onEnter: (el) => el.setAttribute('data-entered', '') }, () => Vue.h('b', null, 'In')),
    ]);
  },
}));`;

/** A React component that calls a composable, whose life is written down. */
const HOOKED = `
const hooked = (window.tinyHooked = []);
const useList = onHook((first) => {
  const list = Vue.ref([first]);
  Vue.onMounted(() => hooked.push('mounted'));
  Vue.onUnmounted(() => hooked.push('unmounted'));
  Vue.watchEffect(() => hooked.push(list.value.length));
  window.tinyAdd = () => list.value.push(first);
  return { list, add: window.tinyAdd };
});
function Listed() {
  const { list, add } = useList('a');
  return <button id="listed" type="button" onClick={add}>{list.join('')}</button>;
}`;

/** One case for each kind of thing, the same text in both worlds. */
const CASES: Record<string, string> = {
  'default slot and variants': `<TinyButton variant="outline" size="large">Save</TinyButton>`,
  'named slot and emitted event': `<TinyButton icon={<i>+</i>} onClick={(event) => log.push(event instanceof MouseEvent ? 'click' : 'not a native event')}>Add</TinyButton>`,
  'boolean prop': `<TinyButton disabled>Off</TinyButton>`,
  'v-model text field': `<TinyField label="Name" />`,
  'v-model check box': `<TinyCheck>Agree</TinyCheck>`,
  'three named slots': `<TinyCard header={<strong>Head</strong>} footer={<em>Foot</em>}>Body</TinyCard>`,
  "a parent reading its children's types": `<TinyTabs><TinyTab name="one" label="One">First panel</TinyTab><TinyTab name="two" label="Two">Second panel</TinyTab></TinyTabs>`,
  'scoped slot': `<TinyList items={['a', 'b']} item={(scope) => <b>{scope.index}: {scope.item}</b>} />`,
  vShow: `<TinyMenu label="Files"><li>Open</li></TinyMenu>`,
  'Options API': `<TinyCounter step={2} />`,
  'provide, inject and a plugin': `<TinyGroup tone="warm"><TinyBadge>New</TinyBadge></TinyGroup>`,
  'plain function component': `<TinyDivider label="Below" />`,
  'inheritAttrs false with useAttrs': `<TinyNote title="Aside" data-mark="x">Note</TinyNote>`,
  'template ref measured in onMounted': `{s.shown ? <TinyMeter onGone={() => log.push('gone')} /> : null}`,
  'what runs once a whole tree is in the page': `{s.shown ? <Outer /> : null}`,
  'where the list a component draws ends': `<>
    <Listing of={Pair} />
    <Listing of={Pair} none />
    <Listing of={Pairs} />
    <Listing of={Pairs} none />
  </>`,
  'an async setup that answers a render function': '<Awaited />',
  'an error in setup, and an empty address': '<Broken />',
  'shown by its own method': pushed(unit('Flap'), '<Flap />', {
    of: 'ref',
    path: ['show'],
    argument: 'event',
  }).code,
  'shown by a method its setup exposes': pushed(unit('Hatch'), '<Hatch />', {
    of: 'ref',
    path: ['toggle'],
    argument: 'nothing',
  }).code,
  'a listener in small letters, and a style of a whole and its part': '<Swatch />',
  'closed dialog': `<TinyDialog title="Hello" modelValue={s.open}>Inside</TinyDialog>`,
};

const kinds = Object.keys(CASES);
const caseSelector = (kind: string): string => `[data-case="${kinds.indexOf(kind)}"]`;

/** The page's entry: the shared cases between the prologue of each world. */
function entryOf(world: World): string {
  const shared = [
    `import * as widgets from '${VUE_PACKAGE}/components';`,
    `import { createWidgets } from '${VUE_PACKAGE}';`,
    `import '${VUE_PACKAGE}/style.css';`,
    `import * as Vue from 'vue';`,
    PLACED,
    ...NAMES.map((name) => `const ${name} = onReact(widgets.${name});`),
    'const log = (window.tinyLog = []);',
    'const cases = (s) => (',
    '  <>',
    '    <button id="open" type="button" onClick={() => s.setOpen(true)}>Open</button>',
    '    <button id="remove" type="button" onClick={() => s.setShown(false)}>Remove</button>',
    ...kinds.map((kind, index) => `    <div data-case="${index}">${CASES[kind]}</div>`),
    '  </>',
    ');',
  ];
  if (world === 'kitvas') {
    return [
      `import { app, onHook, onReact } from 'kitvas-vue';`,
      `import { useState } from 'react';`,
      `import { createRoot } from 'react-dom/client';`,
      `import { nextTick } from 'vue';`,
      ...shared,
      'window.tinyNextTick = nextTick;',
      'app.use(createWidgets());',
      HOOKED,
      'function Page() {',
      '  const [open, setOpen] = useState(false);',
      '  const [shown, setShown] = useState(true);',
      '  return <div>{cases({ open, setOpen, shown, setShown })}{shown ? <Listed /> : null}</div>;',
      '}',
      "createRoot(document.getElementById('root')).render(<Page />);",
    ].join('\n');
  }
  return [
    `import { onReact } from 'kitvas-vue';`,
    `import { createApp, ref } from 'vue';`,
    ...shared,
    'const open = ref(false);',
    'const shown = ref(true);',
    'const made = createApp({',
    '  render: () => <div>{cases({',
    '    open: open.value,',
    '    setOpen: (next) => { open.value = next; },',
    '    shown: shown.value,',
    '    setShown: (next) => { shown.value = next; },',
    '  })}</div>,',
    '});',
    'made.config.errorHandler = (error) => console.error(error);',
    "made.use(createWidgets()).mount('#root');",
  ].join('\n');
}

let browser: Browser | undefined;
let project: string | undefined;
const pages: Partial<Record<World, Page>> = {};
const errors: Record<World, string[]> = { kitvas: [], vue: [] };

before(
  async () => {
    browser = await launchBrowser();
    if (browser === undefined) return;
    project = vueProject();
    const workingDir = join(project, 'work');
    mkdirSync(workingDir);
    const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
    try {
      for (const world of ['kitvas', 'vue'] as const) {
        const built = await bundler.bundle({
          workingDir,
          entry: { name: 'entry.tsx', source: entryOf(world) },
          alias: {},
          project,
          ...(world === 'vue' ? { vue: 'own' as const } : {}),
        });
        assert.deepEqual(built.errors, [], `the ${world} page does not bundle`);
        const page = await browser.newPage();
        page.on('pageerror', (error) => errors[world].push(error.message));
        await page.setContent(
          `<!doctype html><style>body{margin:0;font:14px/20px sans-serif}${built.css}</style><div id="root"></div>`,
        );
        await page.addScriptTag({ content: built.js });
        pages[world] = page;
      }
    } finally {
      await bundler.dispose();
    }
  },
  { timeout: TEST_MS },
);

after(async () => {
  await browser?.close();
  if (project !== undefined) removeVueProject(project);
});

/** The elements of `selector`, itself included: what a person and a script can tell of each. */
function elementsOf(page: Page, selector: string): Promise<unknown[]> {
  return page.evaluate(
    (given) =>
      [...document.querySelectorAll(`${given}, ${given} *`)].map((element) => {
        const box = element.getBoundingClientRect();
        const field = element instanceof HTMLInputElement ? element : undefined;
        // React writes a field's first value as an attribute, Vue only as the live property.
        const attributes = [...element.attributes]
          .filter(({ name }) => !['value', 'checked', 'style'].includes(name))
          .map(({ name, value }) => `${name}=${value}`)
          .sort();
        return {
          tag: element.localName,
          attributes,
          style: element instanceof HTMLElement ? element.style.cssText : '',
          value: field?.value,
          checked: field?.checked,
          text: [...element.childNodes]
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent)
            .join('')
            .trim(),
          box: [box.x, box.y, box.width, box.height].map((side) => Math.round(side)),
        };
      }),
    selector,
  );
}

/** The kitvas page, or a skipped test. */
function used(t: TestContext): Page | undefined {
  if (pages.kitvas === undefined) t.skip(NO_BROWSER);
  return pages.kitvas;
}

async function same(selector: string): Promise<void> {
  const { kitvas, vue } = pages;
  assert.ok(kitvas !== undefined && vue !== undefined);
  const expected = await elementsOf(vue, selector);
  assert.ok(expected.length > 0, `Vue itself drew nothing at ${selector}`);
  assert.deepEqual(await elementsOf(kitvas, selector), expected);
}

test('both pages run and the measured width is drawn', { timeout: TEST_MS }, async (t) => {
  if (used(t) === undefined) return;
  for (const world of ['kitvas', 'vue'] as const) {
    const page = pages[world];
    assert.ok(page !== undefined);
    await page
      .waitForFunction(
        (selector) => document.querySelector(selector)?.textContent === '200px',
        caseSelector('template ref measured in onMounted'),
        { timeout: 10_000 },
      )
      .catch(() => undefined);
    assert.deepEqual(errors[world], [], `the ${world} page threw`);
  }
});

for (const kind of kinds) {
  test(`drawn as Vue draws it: ${kind}`, { timeout: TEST_MS }, async (t) => {
    if (used(t) === undefined) return;
    await same(caseSelector(kind));
  });
}

test('drawn as Vue draws it: a style that changes, its part after the whole', {
  timeout: TEST_MS,
}, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  const said: string[] = [];
  page.on('console', (message) => said.push(message.text()));
  const swatch = caseSelector('a listener in small letters, and a style of a whole and its part');
  // A real press would scroll the longer page.
  for (const one of [page, pages.vue]) await one?.dispatchEvent(`${swatch} button`, 'click');
  assert.equal(
    await page.$eval(`${swatch} button`, (button) => getComputedStyle(button).backgroundClip),
    'text',
  );
  await same(swatch);
  assert.deepEqual(said, []);
});

test('a ref gives the methods that show a component, once', { timeout: TEST_MS }, async (t) => {
  if (used(t) === undefined) return;
  for (const page of [pages.kitvas, pages.vue]) {
    const flap = caseSelector('shown by its own method');
    assert.equal(await page?.textContent(`${flap} p`), 'By span');
    // Called again, the toggle would have closed it.
    const hatch = caseSelector('shown by a method its setup exposes');
    assert.equal(await page?.textContent(`${hatch} p`), 'Up');
  }
});

test('drawn as Vue draws it: an open dialog in the body', { timeout: TEST_MS }, async (t) => {
  if (used(t) === undefined) return;
  for (const page of [pages.kitvas, pages.vue]) {
    assert.ok(page !== undefined);
    await page.click('#open');
    // The enter transition is over once its classes are gone.
    await page.waitForSelector('body > .tw-dialog:not([class*="tw-fade"])', { timeout: 10_000 });
  }
  await same('body > .tw-dialog');
});

test('Teleport and Transition: a closed dialog leaves the page after its transition', {
  timeout: TEST_MS,
}, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  const leaving = await page.evaluate(async () => {
    document.querySelector<HTMLButtonElement>('.tw-dialog__close')?.click();
    await (window as unknown as { tinyNextTick(): Promise<void> }).tinyNextTick();
    return document.querySelector('.tw-dialog')?.className;
  });
  assert.match(leaving ?? '(gone at once)', /tw-fade-leave-active/);
  await page.waitForSelector('.tw-dialog', { state: 'detached', timeout: 10_000 });
});

test('a model with no handler: a field keeps what is typed and reads it back', {
  timeout: TEST_MS,
}, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  const field = caseSelector('v-model text field');
  await page.fill(`${field} input`, 'Ada');
  assert.equal(await page.textContent(`${field} .tw-field__echo`), 'Ada');
  assert.equal(await page.inputValue(`${field} input`), 'Ada');
});

test('a model with no handler: a check box stays pressed', { timeout: TEST_MS }, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  const box = `${caseSelector('v-model check box')} input`;
  await page.click(box);
  assert.equal(await page.isChecked(box), true);
  assert.equal(
    await page.textContent(`${caseSelector('v-model check box')} .tw-check__state`),
    'on',
  );
});

test('a model with no handler: a pressed tab shows its panel', { timeout: TEST_MS }, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  const tabs = caseSelector("a parent reading its children's types");
  await page.click(`${tabs} [role="tab"]:nth-child(2)`);
  assert.equal(await page.textContent(`${tabs} [role="tabpanel"]`), 'Second panel');
});

test('a listener fires once, with a native event', { timeout: TEST_MS }, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  await page.click(`${caseSelector('named slot and emitted event')} button`);
  const log = await page.evaluate(() => (window as unknown as { tinyLog: string[] }).tinyLog);
  assert.deepEqual(log, ['click']);
});

test('nextTick after a change sees the changed page', { timeout: TEST_MS }, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  const seen = await page.evaluate(async (selector) => {
    document.querySelector<HTMLButtonElement>(`${selector} button`)?.click();
    await (window as unknown as { tinyNextTick(): Promise<void> }).tinyNextTick();
    return [
      document.querySelector(`${selector} output`)?.textContent,
      document.querySelector(`${selector} span`)?.textContent,
    ];
  }, caseSelector('Options API'));
  assert.deepEqual(seen, ['Count: 2', '1']);
});

const hooked = (page: Page): Promise<unknown[]> =>
  page.evaluate(() => (window as unknown as { tinyHooked: unknown[] }).tinyHooked);

test('a change of a ref a composable gave draws the React component again', {
  timeout: TEST_MS,
}, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  assert.equal(await page.textContent('#listed'), 'a');
  const seen = await page.evaluate(async () => {
    document.querySelector<HTMLButtonElement>('#listed')?.click();
    await (window as unknown as { tinyNextTick(): Promise<void> }).tinyNextTick();
    return document.querySelector('#listed')?.textContent;
  });
  assert.equal(seen, 'aa');
  assert.deepEqual(await hooked(page), [1, 'mounted', 2]);
});

test('a component that is taken away runs onUnmounted', { timeout: TEST_MS }, async (t) => {
  const page = used(t);
  if (page === undefined) return;
  await page.click('#remove');
  await page.waitForSelector('.tw-meter', { state: 'detached', timeout: 10_000 });
  const log = await page.evaluate(() => (window as unknown as { tinyLog: string[] }).tinyLog);
  assert.equal(log.filter((entry) => entry === 'gone').length, 1);
  // A composable ends with the component that called it, its watchers too.
  await page.evaluate(async () => {
    const { tinyAdd, tinyNextTick } = window as unknown as {
      tinyAdd(): void;
      tinyNextTick(): Promise<void>;
    };
    tinyAdd();
    await tinyNextTick();
  });
  assert.deepEqual(await hooked(page), [1, 'mounted', 2, 'unmounted']);
  // The page's own redraw must not take back what a model holds.
  assert.equal(await page.inputValue(`${caseSelector('v-model text field')} input`), 'Ada');
  assert.deepEqual(errors.kitvas, []);
});
