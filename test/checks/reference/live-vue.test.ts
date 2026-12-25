// The reference run of a Vue package's examples with the real bundler, Vue itself and a real
// browser: what an example draws outside its place while its own place holds something is no part of
// its markup, and does not take the pointer of the walk; one that asks for its data as it opens is
// read with it; one that a press closes keeps its states up to there. Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { referenceRun } from '../../../src/checks/app/reference-run.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { tempProject } from '../../render/helpers/temp-project.ts';
import { NO_BROWSER } from '../adapters/site.ts';

/**
 * A field that turns itself on when it is pressed, and a sheet it keeps open over the page; a list
 * that asks for its rows; a sheet that a press on it closes, and a panel that is that sheet in a
 * narrow window, which it hears of a little later; a button that counts on while it is held, and works long after a press; a box
 * fixed off the window that says what a press reached; two buttons whose click opens one pane at the
 * end of the page, and one whose hover does; links and a form that lead away; and a pane that draws
 * its own sheet.
 */
const KIT = `import { defineComponent, h, onMounted, ref, Teleport } from 'vue';

export const TinyPick = defineComponent({
  setup() {
    const on = ref(false);
    return () => [
      h('button', { class: { on: on.value }, onMousedown: () => (on.value = true) }, 'Pick'),
      h(Teleport, { to: 'body' }, h('div', { style: 'position: fixed; inset: 0' }, 'Sheet')),
    ];
  },
});

export const TinyList = defineComponent({
  setup() {
    const rows = ref([]);
    onMounted(() => setTimeout(() => (rows.value = ['Oslo', 'Bergen']), 900));
    return () => h('ul', rows.value.length ? rows.value.map((row) => h('li', row)) : 'Loading');
  },
});

export const TinySheet = defineComponent({
  setup() {
    const open = ref(true);
    const close = () => setTimeout(() => (open.value = false), 300);
    const text = () => h('div', { tabindex: -1, style: 'pointer-events: none' }, 'Sheet');
    const sheet = () => h('div', { style: 'position: fixed; inset: 0', onMousedown: close }, [text()]);
    return () => h(Teleport, { to: 'body' }, open.value ? [sheet()] : []);
  },
});

let width = window.innerWidth;
window.addEventListener('resize', () => setTimeout(() => (width = window.innerWidth), 100));

export const TinySwitch = defineComponent({
  setup() {
    const narrow = width < 450;
    return () => (narrow ? h(TinySheet) : h('p', 'Panel'));
  },
});

export const TinyStep = defineComponent({
  setup() {
    const count = ref(0);
    const tick = ref(0);
    let wait;
    let again;
    const release = () => {
      clearTimeout(wait);
      clearInterval(again);
      document.body.removeEventListener('mouseup', release);
    };
    const press = () => {
      count.value += 1;
      document.body.addEventListener('mouseup', release);
      wait = setTimeout(() => (again = setInterval(() => (count.value += 1), 100)), 300);
      const until = performance.now() + 450;
      const work = () => {
        tick.value += 1;
        if (performance.now() < until) setTimeout(work, 20);
      };
      work();
    };
    return () => h('button', { onMousedown: press, title: tick.value }, String(count.value));
  },
});

export const TinyFloat = defineComponent({
  setup() {
    const hit = ref('');
    const press = (event) => (hit.value = event.target.localName);
    const style = 'position: fixed; left: 0; top: -100px';
    return () => h('div', { tabindex: 0, title: hit.value, onMousedown: press }, [h('div', { style }, [h('button', 'Go')])]);
  },
});

export const TinyMenu = defineComponent({
  setup() {
    const menu = ref();
    const open = ({ target }) => menu.value.showPopover({ source: target });
    return () => h('div', [h('button', { onFocus: open }, 'Open'), h('div', { ref: menu, popover: 'manual' }, 'Menu')]);
  },
});

const dot = new Blob(['<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'], { type: 'image/svg+xml' });
export const TinyShown = defineComponent({
  setup() {
    const src = URL.createObjectURL(dot);
    return () => h('div', [h('img', { src }), h('select', { value: 'none' }, [h('option', 'one')])]);
  },
});

customElements.define('tiny-chip', class extends HTMLElement {
  connectedCallback() {
    const own = this.attachShadow({ mode: 'open' });
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(':host { background: var(--ground); background-clip: padding-box; }');
    own.adoptedStyleSheets = [sheet];
    const page = new CSSStyleSheet();
    page.replaceSync('.chip { gap: 5px; }');
    document.adoptedStyleSheets.push(page);
    own.innerHTML = '<!--kept--><b><slot></slot></b><style>b { gap: 2px; }</style>';
  }
});
export const TinyChip = defineComponent({
  setup: (_, { slots }) => () => h('div', [h('tiny-chip', slots.default?.())]),
});

export const TinySensed = () => h('div', ['Sensed', h('object', { type: 'text/html', data: 'about:blank' })]);

export const TinyRise = defineComponent({
  setup() {
    const box = ref();
    onMounted(() => box.value.animate([{ opacity: 0, translate: '0 40px' }, { opacity: 1, translate: '0 8px' }], { duration: 40, fill: 'both' }));
    return () => h('div', { ref: box, style: { opacity: 0.01 } }, 'Risen');
  },
});

customElements.define('tiny-rise', class extends HTMLElement {
  connectedCallback() {
    const own = this.attachShadow({ mode: 'open' });
    own.innerHTML = '<b>Risen</b>';
    own.firstChild.animate([{ opacity: 0 }, { opacity: 0.5 }], { duration: 600, fill: 'both' });
  }
});
export const TinyRiser = () => h('tiny-rise');

export const TinyPlot = defineComponent({
  setup() {
    const plot = ref();
    onMounted(() => {
      const from = performance.now();
      const draw = () => {
        if (performance.now() - from < 700) return requestAnimationFrame(draw);
        plot.value.getContext('2d').fillRect(0, 0, 8, 8);
      };
      draw();
    });
    return () => h('canvas', { ref: plot, width: 8, height: 8 });
  },
});

const over = (text) => h(Teleport, { to: 'body' }, h('div', { style: 'position: fixed; right: 0; bottom: 0' }, text));

export const TinyDrop = defineComponent({
  setup() {
    const open = ref('');
    const spark = ref(false);
    const press = (name) => {
      open.value += name;
      spark.value = true;
      setTimeout(() => (spark.value = false), 500);
    };
    const button = (name) => h('button', { onClick: () => press(name) }, name);
    return () => h('div', [button('one'), button('two'), spark.value && h('i', 'spark'), open.value && over('Pane ' + open.value)]);
  },
});

export const TinyTip = defineComponent({
  setup() {
    const on = ref(false);
    const heard = { onMouseenter: () => (on.value = true), onMouseleave: () => (on.value = false) };
    return () => h('div', [h('button', heard, 'Tip'), on.value && over('Told')]);
  },
});

export const TinyAway = defineComponent({
  setup() {
    const on = ref(false);
    return () => h('div', [
      h('a', { href: 'away.html' }, 'Here'),
      h('a', { href: 'away.html', target: '_blank' }, 'There'),
      h('form', { action: 'away.html' }, [h('button', 'Send')]),
      h('button', { class: { on: on.value }, onClick: () => { window.print(); on.value = true; } }, 'Print'),
    ]);
  },
});

export const TinyPane = () => [h('p', { class: 'pane' }, 'Pane'), h('style', '.pane { gap: 3px }')];
`;

/** What the run says of the example of `name`; undefined, and the test skipped, with no browser. */
async function exampleOf(t: TestContext, name: string) {
  const project = tempProject(['vue'], { 'kit.ts': KIT });
  const tools = renderTools();
  t.after(() => closeRenderTools(tools));
  const run = await referenceRun(
    {
      browser: createPlaywrightBrowser({
        roots: [PLUGIN_ROOT],
        browsersDir: join(tempDir(), 'browsers'),
      }),
      bundler: tools.bundler,
      projectStyles: projectStylesOf(tools),
      pages: 1,
      starter: () => join(PLUGIN_ROOT, 'client', 'starters', 'vue.ts'),
      makeDir: (path) => {
        mkdirSync(path, { recursive: true });
      },
    },
    {
      project,
      package: 'tiny',
      technology: 'vue',
      kit: join(project, 'kit.ts'),
      styles: [],
      examples: [{ key: `${name}.1`, code: `<${name} />`, imports: [name] }],
    },
  );
  if (run.state === 'not-run' && run.why === 'no browser') {
    t.skip(NO_BROWSER);
    return undefined;
  }
  assert.ok(run.state === 'ran', JSON.stringify(run));
  const [one] = run.examples;
  assert.ok(one?.state === 'drawn', JSON.stringify(one));
  return { ...one, css: run.css };
}

// Failed while the sheet was marked as the example's: the pointer pressed it, not the button, and
// the state was kept as rest.
test('the walk presses the control an example holds, under what the example drew over the page', async (t) => {
  const one = await exampleOf(t, 'TinyPick');
  if (one === undefined) return;
  assert.equal(one.html, '<button class="">Pick</button>');
  const pressed = one.states?.find(({ state, width }) => state === 'active' && width === 1280);
  assert.match(pressed?.html ?? '', /^<button class="on"/);
});

// Failed while the sheet stayed in the markup: no original may hold one, so there was none.
test('a sheet an example draws beside its elements is one of the sheets, no part of its markup', async (t) => {
  const one = await exampleOf(t, 'TinyPane');
  if (one === undefined) return;
  assert.equal(one.html, '<p class="pane">Pane</p>');
  assert.match(one.css, /\.pane \{ gap: 3px \}/);
});

// Failed while only `style` elements were read.
test('a sheet its code gives the page with no element is one of the sheets', async (t) => {
  const one = await exampleOf(t, 'TinyChip');
  if (one === undefined) return;
  assert.match(one.css, /\.chip \{ gap: 5px; \}/);
});

test('an example that asks for its data as it opens is read once the data is there', async (t) => {
  const one = await exampleOf(t, 'TinyList');
  if (one === undefined) return;
  assert.equal(one.html, '<ul><li>Oslo</li><li>Bergen</li></ul>');
});

// Failed while an example that drew nothing after an input threw: its whole walk was dropped, and
// the judge gave focus to a control the package had already taken off the page.
test('an example its own press closes keeps what it drew before, and nothing after', async (t) => {
  const one = await exampleOf(t, 'TinySheet');
  if (one === undefined) return;
  assert.match(one.html, /Sheet/);
  assert.deepEqual(one.states, [
    { state: 'focus', control: 0, html: '', width: 1280 },
    { state: 'focus', control: 0, html: '', width: 390 },
  ]);
});

// Failed as the one above: the kept rest went with the walk, and the judge read the wide panel in
// the narrow window.
test('an example that draws otherwise in a narrow window and closes on a press keeps its narrow rest', async (t) => {
  const one = await exampleOf(t, 'TinySwitch');
  if (one === undefined) return;
  assert.equal(one.html, '<p>Panel</p>');
  assert.deepEqual(
    one.states?.map(({ state, width }) => [state, width]),
    [
      ['rest', 390],
      ['focus', 390],
    ],
  );
  assert.match(one.states?.[0]?.html ?? '', /Sheet/);
});

// Failed while the box stayed where it is fixed: the pointer never reached it, so nothing was said
// of its states, and in a window that shows it the press reached the button in its middle.
test('an example whose one root is fixed to the window is walked in the page’s flow, as the judge reads it', async (t) => {
  const one = await exampleOf(t, 'TinyFloat');
  if (one === undefined) return;
  assert.match(one.html, /position: fixed/);
  const pressed = one.states?.filter(({ state, control }) => state === 'active' && control === 0);
  assert.deepEqual(
    pressed?.map(({ html, width }) => [width, /title="(\w*)"/.exec(html)?.[1]]),
    [
      [1280, 'div'],
      [390, 'div'],
    ],
  );
  assert.ok(pressed?.every(({ html }) => html.includes('position: fixed')));
});

// Failed while the state was not kept: no markup tells that the browser shows the menu, nor which
// element it places it at.
test('a state tells what code opened above the page', async (t) => {
  const one = await exampleOf(t, 'TinyMenu');
  if (one === undefined) return;
  assert.doesNotMatch(one.html, /data-kv-layer/);
  const open = one.states?.filter(({ html }) => html.includes('data-kv-layer="popover 0"'));
  assert.deepEqual([...new Set(open?.map(({ state }) => state))], ['active', 'focus', 'click']);
  assert.ok(open?.every(({ html }) => /<button [^>]*data-kv-source="0"/.test(html)));
});

/** The states kept, each with the text of what stood outside the example then. */
const openedIn = (one: Awaited<ReturnType<typeof exampleOf>>) =>
  one?.states?.map(({ state, control, width, outside = '' }) => [
    state,
    control,
    width,
    outside.replace(/<[^>]*>/g, ''),
  ]);

// Failed while a control was only pressed: nothing the click opens was ever kept.
test('a pane a click opens at the end of the page is kept with the click, each on the example mounted anew', async (t) => {
  const one = await exampleOf(t, 'TinyDrop');
  if (one === undefined) return;
  // On the example the first click left, the second would say `Pane onetwo`.
  assert.deepEqual(openedIn(one), [
    ['click', 0, 1280, 'Pane one'],
    ['click', 1, 1280, 'Pane two'],
  ]);
  for (const { html, outside = '' } of one.states ?? []) {
    assert.match(outside, /^<div\b[^>]*position: fixed[^>]*data-kv-outside=""[^>]*>Pane/);
    // Failed while a click was read before what it drew for a moment had left.
    assert.doesNotMatch(html, /spark/);
  }
  // Failed while the rules of the walk were read as the package's: nothing in the kit took a press.
  assert.doesNotMatch(one.css, /data-kv-|pointer-events/);
});

// Failed while only the example's own place was read: the state was kept as rest.
test('a pane a hover opens at the end of the page is kept while the pointer is on the control', async (t) => {
  const one = await exampleOf(t, 'TinyTip');
  if (one === undefined) return;
  assert.deepEqual(openedIn(one), [
    ['hover', 0, 1280, 'Told'],
    ['active', 0, 1280, 'Told'],
    ['click', 0, 1280, 'Told'],
    ['hover', 0, 390, 'Told'],
    ['active', 0, 390, 'Told'],
  ]);
});

// Failed while the browser followed what was clicked: the page was gone, and the states with it. And
// while a form was stopped only as it left: the presses after it gave no focus, each kept as a state.
test('no click leaves the page: the control after two links and a form is clicked too', async (t) => {
  const one = await exampleOf(t, 'TinyAway');
  if (one === undefined) return;
  const [last, ...others] = one.states ?? [];
  assert.deepEqual([last?.state, last?.control, others], ['click', 3, []]);
  assert.match(last?.html ?? '', /<button class="on"/);
  // The link for another window is one again.
  assert.match(last?.html ?? '', /target="_blank"/);
});

// Failed while the address of the picture, which only that page knows, was kept, and nothing told
// that no option is chosen: markup alone shows the first.
test('a picture the page made itself and a list with nothing chosen are kept as they show', async (t) => {
  const one = await exampleOf(t, 'TinyShown');
  if (one === undefined) return;
  assert.match(one.html, /<img src="data:image\/svg\+xml;base64,PHN2Zy[^"]*" data-kv-blob="">/);
  assert.match(one.html, /<select [^>]*data-kv-prop-selected-index="-1">/);
});

// Failed while an original held only what stands in the page's own tree.
test('what an element draws in its own tree is part of its markup, with the sheets of that tree', async (t) => {
  const one = await exampleOf(t, 'TinyChip');
  if (one === undefined) return;
  assert.match(
    one.html,
    /<tiny-chip><template shadowrootmode="open"><style>b \{ gap: 2px; \}<\/style><style>:host \{ background: var\(--ground\); background-clip: padding-box; \}<\/style><b><slot><\/slot><\/b><\/template>/,
  );
});

// Failed while the whole original was refused for it: a blank page is how older code hears a resize.
test('a blank page an element holds to hear its size is no part of what is kept', async (t) => {
  const one = await exampleOf(t, 'TinySensed');
  if (one === undefined) return;
  assert.equal(one.html, '<div>Sensed</div>');
});

// Failed while such an element was kept as it stands before it rose: faint, and in another place.
test('what an animation of the page’s code holds once it is over is kept as the element’s style', async (t) => {
  const one = await exampleOf(t, 'TinyRise');
  if (one === undefined) return;
  assert.equal(one.html, '<div style="opacity: 1; translate: 0px 8px;">Risen</div>');
});

// Failed while only the motion in the page's own tree was waited for.
test('an element that moves in its own tree is kept as it stands once it has come in', async (t) => {
  const one = await exampleOf(t, 'TinyRiser');
  if (one === undefined) return;
  assert.match(one.html, /<b style="opacity: 0\.5;">Risen<\/b>/);
});

// Failed while the page the run writes lost what hears a press let go outside the window: the button
// went on, as if it were still held, whenever its pressed state took longer to read than its wait.
test('a button that repeats while it is held stops once the walk lets it go', async (t) => {
  const one = await exampleOf(t, 'TinyStep');
  if (one === undefined) return;
  const shown = one.states?.map(({ html }) => html.replace(/<[^>]*>/g, ''));
  assert.deepEqual(shown, ['1', '1', '1', '1', '1']);
});

// Failed while only timers and the browser's own animations were waited for: a chart draws itself
// frame by frame, and in the narrow window it was kept before it had drawn anything.
test('a canvas its code draws over several frames is kept once it is drawn', async (t) => {
  const one = await exampleOf(t, 'TinyPlot');
  if (one === undefined) return;
  assert.match(one.html, /data-kv-canvas/);
  assert.deepEqual(one.states ?? [], [], 'the narrow window shows the same picture');
});
