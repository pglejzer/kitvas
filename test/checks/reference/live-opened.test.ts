// The reference run of components that draw only when opened, with the real bundler and a real
// browser: an example that stands with a trigger marked for pressing is pressed as a person opens
// it (focus, then a click), and its original is what the press drew, at the end of the page or
// beside the trigger, the first element carrying the mark. The component's own element, which its
// sheet hides, and the panes around what it drew stay out. An example at rest whose own element
// draws nothing is what its component drew outside every example. Needs Chrome, Edge or Chromium;
// skips when none starts.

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
import { overlayProject, PANELS, PANELS_ENTRIES } from './helpers/tiny-overlay.ts';
import { removeProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

/** What the run answers when pressing the trigger drew nothing outside the example. */
const DREW_NOTHING = 'pressing its trigger drew nothing';

/**
 * The open example of `name` in the source's own markup, as the compiler mounts it: the trigger
 * `by` on `opening`, marked for pressing and given the component by a reference, then the
 * component with the mark. The component is imported first, then its trigger.
 */
function opened(name: string, by: string, opening: string, component: string): ReferenceExample {
  return {
    key: `${name}.1`,
    markup: `${opening}${component.replace('>', ` #kvOpened ${SCOPE_MARK}="${name}">`)}`,
    imports: [name, by].map((one) => ({ name: one, from: PANELS_ENTRIES[0] ?? '' })),
    reads: [{ member: 'opened', fields: [], args: null, as: 'opened' }],
  };
}

/** The menu opened by a click, the clock by focusing its field, and the tip, which no press opens. */
const EXAMPLES: ReferenceExample[] = [
  opened(
    'TinyMenu',
    'TinyMenuTrigger',
    '<button wdMenuFor [wdMenuFor]="kvOpened" data-kv-press></button>',
    '<wd-menu>One</wd-menu>',
  ),
  opened(
    'TinyClock',
    'TinyClockField',
    '<input wdClockFor [wdClockFor]="kvOpened" data-kv-press>',
    '<wd-clock></wd-clock>',
  ),
  opened(
    'TinyTip',
    'TinyTipTrigger',
    '<button wdTipFor [wdTipFor]="kvOpened" data-kv-press></button>',
    '<wd-tip>Hint</wd-tip>',
  ),
  // At rest, shown by its input: its panel moves to the end of the page.
  {
    key: 'TinySheet.1',
    markup: `<wd-sheet [shown]="true" ${SCOPE_MARK}="TinySheet">Note</wd-sheet>`,
    imports: [{ name: 'TinySheet', from: PANELS_ENTRIES[0] ?? '' }],
    reads: [{ member: 'shown', fields: [], args: null, as: 'shown' }],
  },
];

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
function runOnce(): Promise<ReferenceRun> {
  shared ??= (async () => {
    const project = overlayProject();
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
        package: PANELS,
        technology: 'angular',
        entries: PANELS_ENTRIES,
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

function drawn(ran: Ran, key: string): Extract<ReferenceDrawn, { state: 'drawn' }> {
  const one = found(ran, key);
  if (one.state !== 'drawn') assert.fail(`${key} was refused: ${one.why}`);
  return one;
}

/** The opening tag of an element's markup. */
const rootTag = (html: string): string => html.slice(0, html.indexOf('>') + 1);

/** The markup with the mark of `name` taken out of its root, which must carry it. */
function unmarked(html: string, name: string): string {
  const mark = ` ${SCOPE_MARK}="${name}"`;
  assert.ok(rootTag(html).includes(mark), `the root carries the mark: ${html}`);
  return html.replace(mark, '');
}

test('a component opened by a click is the panel the press drew, carrying the mark, without its hidden element or the pane', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html } = drawn(ran, 'TinyMenu.1');
  // The panel the press drew at the end of the page, with the content the example gave it, its
  // attributes in the order the framework writes them.
  assert.equal(unmarked(html, 'TinyMenu'), '<div role="menu" class="wd-menu__panel">One</div>');
  // Neither the menu's element, the pane the panel stood in, nor the trigger is part of it.
  assert.doesNotMatch(html, /<wd-menu|wd-overlay|wdMenuFor|data-kv-press/);
});

test('a component opened through its field is pressed with focus, and what it draws right after the field counts', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html } = drawn(ran, 'TinyClock.1');
  assert.equal(unmarked(html, 'TinyClock'), '<div class="wd-clock__face">12:00</div>');
});

test('what the instance holds is read after the press', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.deepEqual(drawn(ran, 'TinyMenu.1').values, { opened: true });
  assert.deepEqual(drawn(ran, 'TinyClock.1').values, { opened: true });
});

test('an example at rest whose element draws nothing is what it drew at the end of the page, carrying the mark', async (t) => {
  // Failed while the run read only the example's element: the original was `<wd-sheet>` alone.
  const ran = await live(t);
  if (!ran) return;

  const { html, values } = drawn(ran, 'TinySheet.1');
  assert.equal(unmarked(html, 'TinySheet'), '<div class="wd-sheet__panel">Note</div>');
  assert.deepEqual(values, { shown: true });
});

test('a press that draws nothing is refused, and says so', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.deepEqual(found(ran, 'TinyTip.1'), {
    key: 'TinyTip.1',
    state: 'refused',
    why: DREW_NOTHING,
  });
});
