// The reference run of components drawn open at mount, with the real bundler and a real browser.
// What a call changes in one is read as it stands after the call: its original is the whole panel
// its code moved out of its host, not only the elements the call drew new, and a call that draws no
// new element does not refuse the example. Another example's panel, moved out at rest, is never
// part of it. Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { SCOPE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import type { ReferenceDrawn, ReferenceExample, ReferenceRun } from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER } from '../adapters/site.ts';
import { BUBBLES, BUBBLES_ENTRIES, bubblesProject } from './helpers/tiny-drawn-open.ts';
import { removeProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

/** The attribute that names the method the run calls on the component that carries it. */
const OPEN_MARK = 'data-kv-open';

const EXAMPLES: ReferenceExample[] = [
  // Open at mount; its call draws one more element in its panel.
  {
    key: 'TinyBubble.1',
    markup: `<wd-bubble ${SCOPE_MARK}="TinyBubble" ${OPEN_MARK}="fill">Sure?</wd-bubble>`,
    imports: [{ name: 'TinyBubble', from: BUBBLES_ENTRIES[0] ?? '' }],
    reads: [],
  },
  // Its inner panel is open at mount; its call changes only a text.
  {
    key: 'TinyConfirm.1',
    markup: `<wd-confirm ${SCOPE_MARK}="TinyConfirm" ${OPEN_MARK}="retext"></wd-confirm>`,
    imports: [{ name: 'TinyConfirm', from: BUBBLES_ENTRIES[0] ?? '' }],
    reads: [],
  },
];

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
function runOnce(): Promise<ReferenceRun> {
  shared ??= (async () => {
    const project = bubblesProject();
    const tools = renderTools();
    try {
      const deps: ReferenceRunDeps = {
        browser,
        bundler: tools.bundler,
        projectStyles: projectStylesOf(tools),
        pages: 1,
        starter: () => STARTER,
        makeDir: (path) => {
          mkdirSync(path, { recursive: true });
        },
      };
      return await referenceRun(deps, {
        project,
        package: BUBBLES,
        technology: 'angular',
        entries: BUBBLES_ENTRIES,
        styles: [],
        providers: [],
        examples: EXAMPLES,
      });
    } finally {
      removeProject(project);
      await closeRenderTools(tools);
    }
  })();
  return shared;
}

type Ran = Extract<ReferenceRun, { state: 'ran' }>;

/** The run's answer; skips the test on a machine with no browser. */
async function live(t: TestContext): Promise<Ran | undefined> {
  const run = await runOnce();
  if (run.state === 'ran') return run;
  if (run.why === 'no browser') {
    t.skip(NO_BROWSER);
    return undefined;
  }
  assert.fail(`the run did not happen: ${run.why}`);
}

function drawn(ran: Ran, key: string): Extract<ReferenceDrawn, { state: 'drawn' }> {
  const one = ran.examples.find((each) => each.key === key);
  assert.ok(one, `${key} came back`);
  if (one.state !== 'drawn') assert.fail(`${key} was refused: ${one.why}`);
  return one;
}

/** The panel, its opening tag carrying the mark of `name`. */
const PANEL_ROOT = (name: string): RegExp =>
  new RegExp(
    `^<div\\b(?=[^>]*\\sclass="wd-bubble__panel")(?=[^>]*\\s${SCOPE_MARK}="${name}")[^>]*>`,
  );

// Failed while only the elements new since the call were kept: the original was the bare icon.
test('a component drawn open at mount that a call fills is its whole moved-out panel, not only what the call drew', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html } = drawn(ran, 'TinyBubble.1');
  assert.match(html, PANEL_ROOT('TinyBubble'));
  assert.match(html, /Sure\?[\s\S]*<i class="wd-bubble__icon"><\/i>/);
  // Another example's panel, moved out at rest, is not pulled in.
  assert.equal(html.match(/wd-bubble__panel/g)?.length, 1);
  assert.doesNotMatch(html, /Really\?|wd-confirm__text/);
});

// Failed while a call that drew no new element was refused with "opening it drew nothing".
test('a wrapper whose inner panel is drawn at mount, changed by a call in text only, is not refused: its original is that panel', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html } = drawn(ran, 'TinyConfirm.1');
  assert.match(html, PANEL_ROOT('TinyConfirm'));
  assert.match(html, /<span class="wd-confirm__text">Really\?<\/span>/);
  assert.equal(html.match(/wd-bubble__panel/g)?.length, 1);
  assert.doesNotMatch(html, /Sure\?|wd-bubble__icon/);
});
