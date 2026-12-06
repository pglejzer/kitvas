// The walk of the examples a reference run opens, with the real bundler and a real browser: right
// after an example is opened, what opening drew is walked as an example at rest is, in each window
// the judge reads. Each state the package's own code sets on a control of it comes back as the
// markup of what opening drew, in the frame of its original; while one is walked, the other
// examples and what the ones before it opened are hidden. One whose opening drew no control is
// walked with nothing kept, and one that drew nothing is not walked. Needs Chrome, Edge or
// Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import {
  FOCUS_MARK,
  OPENED_MARK,
  PRESS_MARK,
  SCOPE_MARK,
} from '../../../src/checks/domain/kit/original-page.ts';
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

/**
 * An example of `name` under `key` that a press of the trigger `by` opens, as the compiler mounts
 * it: the trigger marked for pressing and given the component by a reference, then the component
 * with the mark.
 */
function pressed(key: string, name: string, [by, attribute]: [string, string]): ReferenceExample {
  const tag = `wd-${name.slice('Tiny'.length).toLowerCase()}`;
  return {
    key,
    markup: `<button ${attribute} [${attribute}]="kvOpened" ${PRESS_MARK}></button><${tag} #kvOpened ${SCOPE_MARK}="${name}"></${tag}>`,
    imports: [name, by].map((one) => ({ name: one, from: PANELS_ENTRIES[0] ?? '' })),
    reads: [],
  };
}

/**
 * Two lists whose panels hold options, a menu whose panel holds no control between them, a tip no
 * press opens, and a third list whose panel the run finds by its class.
 */
const EXAMPLES: ReferenceExample[] = [
  pressed('TinyList.1', 'TinyList', ['TinyListTrigger', 'wdListFor']),
  pressed('TinyMenu.1', 'TinyMenu', ['TinyMenuTrigger', 'wdMenuFor']),
  pressed('TinyList.2', 'TinyList', ['TinyListTrigger', 'wdListFor']),
  pressed('TinyTip.1', 'TinyTip', ['TinyTipTrigger', 'wdTipFor']),
  // A part of the list its opening draws, with no root of its own marked: found by its class.
  {
    ...pressed('TinyList.3', 'TinyList', ['TinyListTrigger', 'wdListFor']),
    markup: `<button wdListFor [wdListFor]="kvOpened" ${PRESS_MARK}></button><wd-list #kvOpened></wd-list>`,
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

function drawn(ran: Ran, key: string): Extract<ReferenceDrawn, { state: 'drawn' }> {
  const one = ran.examples.find((each) => each.key === key);
  assert.ok(one, `${key} came back`);
  if (one.state !== 'drawn') assert.fail(`${key} was refused: ${one.why}`);
  return one;
}

/**
 * What the package wrote on the pressed option (`data-wd-<name>`: where it lay, how wide its list
 * was), of each state in order.
 */
const written = (ran: Ran, key: string, name: string): (string | undefined)[] =>
  (drawn(ran, key).states ?? []).map(
    ({ html }) => new RegExp(`data-wd-${name}="(\\d+)"`).exec(html)?.[1],
  );

test('an example opened by a press is walked once open: a press of each control it drew is kept, in each window', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  for (const key of ['TinyList.1', 'TinyList.2']) {
    // The package marks an option on a press only: under the pointer and with focus given by a key
    // it shows what a page with no script shows.
    assert.deepEqual(
      drawn(ran, key).states?.map(({ state, control, width }) => [state, control, width]),
      [
        ['active', 0, 1280],
        ['active', 1, 1280],
        ['active', 0, 390],
        ['active', 1, 390],
      ],
      key,
    );
  }
});

test('a state of an opened example is what opening drew then, in the frame of its original', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states = [] } = drawn(ran, 'TinyList.1');
  // The original is read before the walk: neither the press nor the walk's own mark is in it.
  assert.doesNotMatch(html, new RegExp(`wd-list__option--down|data-wd-|${OPENED_MARK}`));
  assert.equal(states.length, 4);
  for (const [at, each] of states.entries()) {
    // The panel alone, its first element carrying the component's mark: neither the pane around it,
    // the trigger, the mark the walk finds it by, nor the tip the pointer drew.
    assert.match(each.html, new RegExp(`^<div\\b[^>]*\\s${SCOPE_MARK}="TinyList"[^>]*>`));
    assert.doesNotMatch(each.html, new RegExp(`wd-overlay|wdListFor|wd-tip|${OPENED_MARK}`));
    // Only the pressed option differs from rest: marked by the package, with focus as a press gives.
    const options = each.html.match(/<button\b[^>]*>/g) ?? [];
    assert.equal(options.length, 2);
    for (const [control, option] of options.entries()) {
      const down = control === at % 2;
      assert.equal(option.includes('wd-list__option--down'), down, option);
      assert.equal(option.includes(` ${FOCUS_MARK}=""`), down, option);
    }
    const rest = each.html
      .replace(' wd-list__option--down', () => '')
      .replace(/ data-wd-top="\d+" data-wd-width="\d+"/, () => '')
      .replace(` ${FOCUS_MARK}=""`, () => '');
    assert.equal(rest, html);
  }
});

test('an opened example is walked alone: the other examples and what the ones before it opened are hidden', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  // The second list is opened with the menu's panel still open above its own (the first one's
  // closed on the press that opened the menu): its options lie where the first one's lay only
  // while that is hidden.
  const first = written(ran, 'TinyList.1', 'top');
  assert.equal(first.length, 4);
  for (const top of first) assert.match(top ?? '', /^\d+$/);
  assert.deepEqual(written(ran, 'TinyList.2', 'top'), first);
});

test("an opened example is walked in the page's flow, as the judge's page holds it, with no backdrop over it, and a press let go off the page closes nothing", async (t) => {
  const ran = await live(t);
  if (!ran) return;

  // The pane holds the list 160 px wide in a layer above the page; the judge's page holds it as
  // wide as the page's content, inside the frame's 16 px on each side. A list that closes on a
  // click outside it stays open through each press, and the backdrop its code drew does not take
  // the pointer once the list stands in the flow under it: every state of both windows is kept.
  assert.deepEqual(written(ran, 'TinyList.1', 'width'), ['1248', '1248', '358', '358']);
});

test('an opened example that drew no control is walked with nothing kept, and one that drew nothing is not walked', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.deepEqual(drawn(ran, 'TinyMenu.1').states, []);
  const tip = ran.examples.find((each) => each.key === 'TinyTip.1');
  assert.equal(tip?.state, 'refused');
  assert.equal(tip !== undefined && 'states' in tip, false);
});

// Failed while each read looked the part up again by its class: the walk had moved the part to the
// end of the page, and the tip the pointer drew at its start was found first and kept as a state.
test('a part found by its class is read on the element its opening drew, never on a tip the walk drew', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states = [] } = drawn(ran, 'TinyList.3');
  assert.match(html, /^<div\b[^>]*class="wd-list__panel"/);
  // Only the presses differ from rest, as for the lists marked at their root.
  assert.deepEqual(
    states.map(({ state, control, width }) => [state, control, width]),
    [
      ['active', 0, 1280],
      ['active', 1, 1280],
      ['active', 0, 390],
      ['active', 1, 390],
    ],
  );
  for (const each of states) assert.doesNotMatch(each.html, /wd-tip/);
});
