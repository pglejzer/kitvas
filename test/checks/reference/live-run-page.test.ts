// The reference run of parts whose drawing depends on the page the run stands them in, with the real
// bundler and a real browser: a part in a parent that takes no area is held whole in it; a style a
// class adds to the page for one instance and removes with it is kept when the run mounts the
// example anew; a panel opened by a call is placed with its opener in view, and the page has heard
// that scroll before the call; a panel placed at rest is walked as it stands alone; a press drags
// nothing; what the page reported by itself comes back. Needs Chrome, Edge or Chromium; skips when
// none starts.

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
import { removeProject } from './helpers/tiny-package.ts';
import { PAGE, PAGE_ENTRIES, pageProject } from './helpers/tiny-run-page.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

const FROM = PAGE_ENTRIES[0] ?? '';
const imported = (...names: string[]): ReferenceExample['imports'] =>
  names.map((name) => ({ name, from: FROM }));
const example = (key: string, markup: string, ...names: string[]): ReferenceExample => ({
  key,
  markup,
  imports: imported(...names),
  reads: [],
});

const EXAMPLES: ReferenceExample[] = [
  example(
    'TinyPane.1',
    `<wd-frame><wd-pane ${SCOPE_MARK}="TinyPane"></wd-pane></wd-frame>`,
    'TinyPane',
    'TinyFrame',
  ),
  example(
    'TinyLeaf.1',
    `<wd-box><wd-leaf ${SCOPE_MARK}="TinyLeaf"></wd-leaf></wd-box>`,
    'TinyLeaf',
    'TinyBox',
  ),
  example('TinySlide.1', `<wd-slide ${SCOPE_MARK}="TinySlide"></wd-slide>`, 'TinySlide'),
  example('TinyReel.1', `<wd-reel ${SCOPE_MARK}="TinyReel"></wd-reel>`, 'TinyReel'),
  example('TinyTall.1', `<wd-tall ${SCOPE_MARK}="TinyTall"></wd-tall>`, 'TinyTall'),
  example(
    'TinyDrop.1',
    `<wd-drop ${OPEN_MARK}="show" ${EVENT_MARK} ${SCOPE_MARK}="TinyDrop"></wd-drop>`,
    'TinyDrop',
  ),
  example('TinyLid.1', `<wd-lid ${OPEN_MARK}="open" ${SCOPE_MARK}="TinyLid"></wd-lid>`, 'TinyLid'),
  example(
    'TinyLift.1',
    `<wd-lift ${OPEN_MARK}="check" ${EVENT_MARK} ${SCOPE_MARK}="TinyLift"></wd-lift>`,
    'TinyLift',
  ),
  example('TinyFlap.1', `<wd-flap ${SCOPE_MARK}="TinyFlap"></wd-flap>`, 'TinyFlap'),
  example('TinyGrip.1', `<wd-grip ${SCOPE_MARK}="TinyGrip"></wd-grip>`, 'TinyGrip'),
  example('TinyEditor.1', `<wd-editor ${SCOPE_MARK}="TinyEditor"></wd-editor>`, 'TinyEditor'),
  // The run's page goes on below the openers, as it does in the middle of a long page: the page
  // can then scroll an opener to its top.
  example('TinyTall.2', `<wd-tall ${SCOPE_MARK}="TinyTall"></wd-tall>`, 'TinyTall'),
];

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
function runOnce(): Promise<ReferenceRun> {
  shared ??= (async () => {
    const project = pageProject();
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
        package: PAGE,
        technology: 'angular',
        entries: PAGE_ENTRIES,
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

// Failed while a parent with no area of its own made the run read the part alone: its original was
// the part in the viewport, where its copy has a parent.
test('a part in a parent that takes no area, with nothing moved out, is held whole in it', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const filled = drawn(ran, 'TinyPane.1');
  assert.equal(filled.whole, true);
  assert.match(filled.html, /^<wd-frame\b[\s\S]*<wd-pane\b[^>]*data-kv-scope="TinyPane"/);
  const empty = drawn(ran, 'TinyLeaf.1');
  assert.equal(empty.whole, true);
  assert.match(empty.html, /^<wd-box\b[\s\S]*<wd-leaf\b[^>]*data-kv-scope="TinyLeaf"/);
});

// Failed while the run read the sheets last: the instance mounted anew in the narrow window had
// removed the sheet of the one it replaced.
test('a style a class adds for one instance and removes with it is kept when the example is mounted anew', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  for (const [prefix, how] of [
    ['wd-slide', 'by the document'],
    ['wd-reel', 'by the renderer'],
  ] as const) {
    const own = new RegExp(`^#${prefix}-\\d+ \\.wd-item\\{`);
    const kept: string[] = ran.written.filter((text) => own.test(text));
    assert.ok(kept.length >= 2, `a sheet of each instance, added ${how}: ${kept.join()}`);
    assert.equal(new Set(kept).size, kept.length, `each once, added ${how}`);
    const inCss: readonly string[] =
      ran.css.match(new RegExp(`#${prefix}-\\d+ \\.wd-item\\{`, 'g')) ?? [];
    assert.equal(inCss.length, kept.length, `the css holds each once, added ${how}`);
  }
});

// Failed while the opener stood far down the run's page: a panel placed by the room under its
// opener flipped, as it does not on the judge's page.
test('an example opened by a call is opened with its opener in view', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.match(drawn(ran, 'TinyDrop.1').html, /data-wd-flip="false"/);
  assert.match(drawn(ran, 'TinyLid.1').html, /data-wd-flip="false"/);
});

// Failed while the call was made in the same turn as the run's scroll: the page heard of the scroll
// after the call, the component closed again, and the example was refused.
test('the page has heard the scroll that brings an opener in view before the call opens it', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.match(drawn(ran, 'TinyLift.1').html, /<div class="wd-lift__up"[^>]*>Up<\/div>/);
});

// Failed while the example was walked as the run's long page had drawn it: its panel stood above its
// opener for want of room below, as it does not on the judge's page.
test('a panel open at rest that its code places by the room around it is kept as it stands alone', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states = [] } = drawn(ran, 'TinyFlap.1');
  assert.match(html, /top: -135px/);
  const rests = states.filter(({ state }) => state === 'rest');
  assert.deepEqual(
    rests.map(({ width }) => width),
    [1280, 390],
  );
  for (const rest of rests) assert.match(rest.html, /top: 35px/);
});

// Failed while the pointer left a pressed control for the code of the page too: the states kept after
// it had the example where it was dragged to.
test('a press the pointer leaves drags no example', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, states = [] } = drawn(ran, 'TinyGrip.1');
  for (const kept of [html, ...states.map((state) => state.html)])
    assert.doesNotMatch(kept, /left:/);
});

test('an error the package throws and a file it asks for and does not get come back', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  assert.deepEqual(drawn(ran, 'TinyEditor.1').errors, [
    'cannot load the editor',
    'assets/editor.js (Not Found)',
  ]);
});
