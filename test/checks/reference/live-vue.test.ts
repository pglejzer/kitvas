// The reference run of a Vue package's examples with the real bundler, Vue itself and a real
// browser: what an example draws outside its place while its own place holds something is no part of
// its markup, and does not take the pointer of the walk. Needs Chrome, Edge or Chromium; skips when
// none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { referenceRun } from '../../../src/checks/app/reference-run.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { tempProject } from '../../render/helpers/temp-project.ts';
import { NO_BROWSER } from '../adapters/site.ts';

/** A field that turns itself on when it is pressed, and a sheet it keeps open over the page. */
const KIT = `import { defineComponent, h, ref, Teleport } from 'vue';

export const TinyPick = defineComponent({
  setup() {
    const on = ref(false);
    return () => [
      h('button', { class: { on: on.value }, onMousedown: () => (on.value = true) }, 'Pick'),
      h(Teleport, { to: 'body' }, h('div', { style: 'position: fixed; inset: 0' }, 'Sheet')),
    ];
  },
});
`;

// Failed while the sheet was marked as the example's: the pointer pressed it, not the button, and
// the state was kept as rest.
test('the walk presses the control an example holds, under what the example drew over the page', async (t) => {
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
      examples: [{ key: 'TinyPick.1', code: '<TinyPick />', imports: ['TinyPick'] }],
    },
  );
  if (run.state === 'not-run' && run.why === 'no browser') return t.skip(NO_BROWSER);
  assert.ok(run.state === 'ran', JSON.stringify(run));
  const [one] = run.examples;
  assert.ok(one?.state === 'drawn', JSON.stringify(one));
  assert.equal(one.html, '<button class="">Pick</button>');
  const pressed = one.states?.find(({ state, width }) => state === 'active' && width === 1280);
  assert.match(pressed?.html ?? '', /^<button class="on"/);
});
