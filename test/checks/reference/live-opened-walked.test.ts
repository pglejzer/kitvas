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
  OPEN_MARK,
  OPENED_MARK,
  OUTSIDE_MARK,
  POINT_MARK,
  PRESS_MARK,
  SCOPE_MARK,
} from '../../../src/checks/domain/kit/original-page.ts';
import type {
  ReferenceDrawn,
  ReferenceExample,
  ReferenceRun,
  ReferenceState,
} from '../../../src/kit/index.ts';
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
  // At rest, first: its code locks the page as it starts, and never lets go.
  {
    key: 'TinyLock.1',
    markup: `<wd-lock ${SCOPE_MARK}="TinyLock"></wd-lock>`,
    imports: [{ name: 'TinyLock', from: PANELS_ENTRIES[0] ?? '' }],
    reads: [],
  },
  pressed('TinyList.1', 'TinyList', ['TinyListTrigger', 'wdListFor']),
  pressed('TinyMenu.1', 'TinyMenu', ['TinyMenuTrigger', 'wdMenuFor']),
  pressed('TinyList.2', 'TinyList', ['TinyListTrigger', 'wdListFor']),
  pressed('TinyTip.1', 'TinyTip', ['TinyTipTrigger', 'wdTipFor']),
  // A part of the list its opening draws, with no root of its own marked: found by its class.
  {
    ...pressed('TinyList.3', 'TinyList', ['TinyListTrigger', 'wdListFor']),
    markup: `<button wdListFor [wdListFor]="kvOpened" ${PRESS_MARK}></button><wd-list #kvOpened></wd-list>`,
  },
  // A part its opener's panel holds, with no element of the opener's own: marked in the example.
  {
    key: 'TinyNote.1',
    markup: `<button wdHolderFor [wdHolderFor]="kvOpened" ${PRESS_MARK}></button><wd-holder #kvOpened><wd-note ${SCOPE_MARK}="TinyNote"></wd-note></wd-holder>`,
    imports: ['TinyNote', 'TinyHolderTrigger', 'TinyHolder'].map((name) => ({
      name,
      from: PANELS_ENTRIES[0] ?? '',
    })),
    reads: [],
  },
  // At rest, a field whose focus opens its panel and whose blur closes it a frame later.
  {
    key: 'TinyDrawer.1',
    markup: `<wd-drawer ${SCOPE_MARK}="TinyDrawer"></wd-drawer>`,
    imports: [{ name: 'TinyDrawer', from: PANELS_ENTRIES[0] ?? '' }],
    reads: [],
  },
  // Opened in their own element by their own method, then closed by their own code during the walk.
  ...['TinyFlyout', 'TinyNotice'].map(
    (name): ReferenceExample => ({
      key: `${name}.1`,
      markup: `<wd-${name.slice('Tiny'.length).toLowerCase()} ${OPEN_MARK}="show" ${SCOPE_MARK}="${name}"></wd-${name.slice('Tiny'.length).toLowerCase()}>`,
      imports: [{ name, from: PANELS_ENTRIES[0] ?? '' }],
      reads: [],
    }),
  ),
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
  pressedOf(drawn(ran, key).states).map(
    ({ html }) => new RegExp(`data-wd-${name}="(\\d+)"`).exec(html)?.[1],
  );

/** The states of a press alone. */
const pressedOf = (states: ReferenceState[] = []): ReferenceState[] =>
  states.filter(({ state }) => state === 'active');

/** What the walk keeps of a list: its tip under the pointer, and its press, in each window. */
const VISITED = [1280, 390].flatMap((width) =>
  [0, 1].flatMap((control) => [
    ['hover', control, width],
    ['active', control, width],
  ]),
);

test('an example opened by a press is walked once open: a press of each control it drew is kept, in each window, and none is clicked', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  for (const key of ['TinyList.1', 'TinyList.2']) {
    // The package marks an option on a press only: with focus given by a key it shows what a page
    // with no script shows.
    assert.deepEqual(
      drawn(ran, key).states?.map(({ state, control, width }) => [state, control, width]),
      VISITED,
      key,
    );
  }
});

// Failed while only the example's own element was read: under the pointer it is as at rest.
test('what a hover opens outside the example is kept beside its markup, while it stands there', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { states = [] } = drawn(ran, 'TinyList.1');
  assert.ok(states.length > 0);
  for (const { html, outside = '' } of states) {
    assert.match(outside, new RegExp(`^<div\\b[^>]*\\bwd-tip\\b[^>]*${OUTSIDE_MARK}=""`));
    // The tip alone: the pane the list stands in was open before the pointer came.
    assert.doesNotMatch(outside, /wd-overlay/);
    assert.doesNotMatch(html, /wd-tip/);
  }
});

test('a state of an opened example is what opening drew then, in the frame of its original', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states: kept } = drawn(ran, 'TinyList.1');
  const states = pressedOf(kept);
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
      .replace(` ${FOCUS_MARK}=""`, () => '')
      .replace(new RegExp(` ${POINT_MARK}="[^"]*"`), () => '');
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
  // The lock an example before it left on the page moves none of that frame.
  assert.deepEqual(written(ran, 'TinyList.1', 'width'), ['1248', '1248', '358', '358']);
  // Failed while it stood under its opener: what its code places by where a control lies, as a
  // tip, was lower than on the judge's page by the opener's height.
  assert.equal(written(ran, 'TinyList.1', 'top')[0], '16');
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
  assert.deepEqual(
    states.map(({ state, control, width }) => [state, control, width]),
    VISITED,
  );
  for (const each of states) assert.doesNotMatch(each.html, /wd-tip/);
});

// Failed while each read looked the root up again: the walk had moved the part to the end of the
// page, so the read took the part's own element for a root, then the holder's panel around it, and
// kept that focusable panel as a rest of its own.
test("a part in its opener's panel is read as that part at every read: the panel is never a rest", async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states = [] } = drawn(ran, 'TinyNote.1');
  assert.match(html, new RegExp(`^<wd-note\\b[^>]*\\s${SCOPE_MARK}="TinyNote"`));
  assert.doesNotMatch(html, /wd-holder__panel/);
  assert.deepEqual(states, []);
});

// Failed while focus came right after the blur: the blur's close, a frame later, hid the panel the
// focus had opened, and the kept focus state showed it closed.
test("the walk gives focus once the blur's close is done: the kept focus state holds the panel open", async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { states = [] } = drawn(ran, 'TinyDrawer.1');
  for (const width of [1280, 390]) {
    const focus = states.find((each) => each.state === 'focus' && each.width === width);
    assert.ok(focus, `a focus state was kept at ${width}`);
    assert.doesNotMatch(focus.html, /\bhidden\b/, `the panel is open at ${width}`);
  }
});

// Failed while the walk, having stood an opened element at the end of the page, read it there as
// what its code moved out of itself: once its code closed it, the empty element was kept as a rest
// in each window, and the judge read the original closed.
test('an opened example its own code closes during the walk is left unwalked: its original is what opening drew', async (t) => {
  const ran = await live(t);
  if (!ran) return;
  for (const key of ['TinyFlyout.1', 'TinyNotice.1']) {
    const one = drawn(ran, key);
    assert.doesNotMatch(one.html, /\bhidden\b/, `${key} is drawn open`);
    assert.equal(one.states, undefined, `${key} keeps no state`);
  }
});
