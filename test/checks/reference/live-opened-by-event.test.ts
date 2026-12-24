// The reference run of a component a person's event opens, with the real bundler and a real
// browser: marked with its method and the event mark, the method is given an event made on the
// component's own element, and what it drew inside that element alone is the original, the root
// with it, without the run's marks; compared with a number, that event stands above it. Marked with
// the method alone, it is given nothing. Needs
// Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { EVENT_MARK, OPEN_MARK, SCOPE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import type { ReferenceDrawn, ReferenceExample, ReferenceRun } from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER } from '../adapters/site.ts';
import { BUBBLES, BUBBLES_ENTRIES, bubblesProject } from './helpers/tiny-opened-by-event.ts';
import { removeProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

/** The bubble's example marked with `marks`, as the compiler mounts it. */
const bubble = (key: string, marks: string): ReferenceExample => ({
  key,
  markup: `<wd-bubble ${marks} ${SCOPE_MARK}="TinyBubble"></wd-bubble>`,
  imports: [{ name: 'TinyBubble', from: BUBBLES_ENTRIES[0] ?? '' }],
  reads: [{ member: 'shown', fields: [], args: null, as: 'shown' }],
});

const EXAMPLES: ReferenceExample[] = [
  bubble('TinyBubble.1', `${OPEN_MARK}="show" ${EVENT_MARK}`),
  bubble('TinyBubble.2', `${OPEN_MARK}="show"`),
  {
    key: 'TinyRise.1',
    markup: `<wd-rise ${OPEN_MARK}="check" ${EVENT_MARK} ${SCOPE_MARK}="TinyRise"></wd-rise>`,
    imports: [{ name: 'TinyRise', from: BUBBLES_ENTRIES[0] ?? '' }],
    reads: [{ member: 'render', fields: [], args: null, as: 'render' }],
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

function found(ran: Ran, key: string): ReferenceDrawn {
  const one = ran.examples.find((each) => each.key === key);
  assert.ok(one, `${key} came back`);
  return one;
}

// Failed while the run called the method with no argument: it threw reading the event, and the
// component was refused; with nothing drawn outside its element, it was refused too.
test('a method marked with the event is given one made on the component, and the root is what it drew', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const one = found(ran, 'TinyBubble.1');
  if (one.state !== 'drawn') assert.fail(`TinyBubble.1 was refused: ${one.why}`);
  assert.match(
    one.html,
    /^<wd-bubble\b[^>]*\bdata-kv-scope="TinyBubble"[^>]*>[\s\S]*<div class="wd-bubble__panel" data-wd-on="wd-bubble" data-wd-placed="true">Hi<\/div>[\s\S]*<\/wd-bubble>$/,
  );
  assert.doesNotMatch(one.html, /data-kv-open|data-kv-event|data-kv-opened/);
  assert.deepEqual(one.values, { shown: true });
});

// Failed while each read of the walk looked the root up in its example only: the walk had stood the
// root at the end of the page, so the read took it for a part, marked it a second time and kept that
// as a rest of its own in each window, though nothing had changed.
test('a root its opening drew inside is read where the walk stood it: no rest of its own is kept', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const one = found(ran, 'TinyBubble.1');
  if (one.state !== 'drawn') assert.fail(`TinyBubble.1 was refused: ${one.why}`);
  assert.deepEqual(one.states, []);
});

// Failed while the event the run made stood for no number: the button's method compared it with
// its threshold, drew nothing, and the example was refused.
test('a method marked with the event that compares a number with its threshold is given one above it', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const one = found(ran, 'TinyRise.1');
  if (one.state !== 'drawn') assert.fail(`TinyRise.1 was refused: ${one.why}`);
  assert.match(one.html, /<button class="wd-rise__up">Up<\/button>/);
  assert.deepEqual(one.values, { render: true });
});

test('a method marked without the event is given nothing', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.equal(found(ran, 'TinyBubble.2').state, 'refused');
});
