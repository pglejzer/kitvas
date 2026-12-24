// The reference run of a Vue package's examples with the real bundler, Vue itself and a real
// browser: what an example draws outside its place while its own place holds something is no part of
// its markup, and does not take the pointer of the walk; one that asks for its data as it opens is
// read with it. Needs Chrome, Edge or Chromium; skips when none starts.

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

/** A field that turns itself on when it is pressed, and a sheet it keeps open over the page. */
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
  return one;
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

test('an example that asks for its data as it opens is read once the data is there', async (t) => {
  const one = await exampleOf(t, 'TinyList');
  if (one === undefined) return;
  assert.equal(one.html, '<ul><li>Oslo</li><li>Bergen</li></ul>');
});
