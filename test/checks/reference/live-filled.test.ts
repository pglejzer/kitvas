// The reference run of a part out of flow in a parent that takes text, with the real bundler and a
// real browser: stood in its parent with nothing beside it, the parent draws no area and the part,
// as high as the parent, none either. The run stands it again as its mount holds it behind the
// parent's name (`held`), and says so; where the parent draws an area, it keeps its stand. A part
// that throws alone is held too, in the component, or the service, that draws it; one whose holder
// draws nothing of it keeps its own stand. The package is the invented one of `helpers/tiny-opened-by-code.ts`. Needs Chrome, Edge or Chromium;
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
import {
  FACE_SHEET,
  OPENERS,
  OPENERS_ENTRIES,
  openersProject,
} from './helpers/tiny-opened-by-code.ts';
import { removeProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

const FROM = OPENERS_ENTRIES[0] ?? '';
const imported = (...names: string[]): ReferenceExample['imports'] =>
  names.map((name) => ({ name, from: FROM }));
const IMPORTS = imported('TinyKnob', 'TinyFrame');

/** A knob in its frame as the compiler mounts it, `style` on the frame; held behind its name. */
const knob = (key: string, style: string): ReferenceExample => {
  const inFrame = (text: string): string =>
    `<wd-frame${style}>${text}<wd-knob ${SCOPE_MARK}="TinyKnob"></wd-knob></wd-frame>`;
  return {
    key,
    markup: inFrame(''),
    imports: IMPORTS,
    reads: [],
    held: { markup: inFrame('Frame'), imports: IMPORTS },
  };
};

/** A latch as the compiler mounts it, which throws alone, held as `held` gives it. */
const latch = (key: string, held: NonNullable<ReferenceExample['held']>): ReferenceExample => ({
  key,
  markup: `<wd-latch ${SCOPE_MARK}="TinyLatch"></wd-latch>`,
  imports: imported('TinyLatch'),
  reads: [],
  held,
});

/** A picker, which draws no area alone, held in the stages, which draw nothing of it. */
const picker = (key: string): ReferenceExample => ({
  key,
  markup: `<wd-picker ${SCOPE_MARK}="TinyPicker"></wd-picker>`,
  imports: imported('TinyPicker'),
  reads: [],
  held: { markup: '<wd-stages></wd-stages>', imports: imported('TinyPicker', 'TinyStages') },
});

const EXAMPLES: ReferenceExample[] = [
  // A bare frame's knob, and one of a frame with a height of its own.
  knob('TinyKnob.1', ''),
  knob('TinyKnob.2', ' style="height: 10px"'),
  // Held in the ward that draws it, in a blind that draws none, and in the ward a service draws.
  latch('TinyLatch.1', {
    markup: '<wd-ward></wd-ward>',
    imports: imported('TinyLatch', 'TinyWard'),
  }),
  latch('TinyLatch.2', {
    markup: '<wd-blind></wd-blind>',
    imports: imported('TinyLatch', 'TinyBlind'),
  }),
  latch('TinyLatch.3', {
    markup: 'Ward',
    imports: imported('TinyLatch', 'TinyWard'),
    service: { name: 'TinyWarden', from: FROM, method: 'show', gives: 'text' },
  }),
  picker('TinyPicker.1'),
  // The toaster takes the component in a field of the object it is given.
  {
    key: 'TinyToastShell.1',
    markup: 'Sent',
    imports: imported('TinyToastShell'),
    reads: [],
    service: {
      name: 'TinyToaster',
      from: FROM,
      method: 'showWith',
      gives: 'content',
      member: 'body',
    },
  },
  picker('TinyPicker.2'),
];

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
async function run(): Promise<ReferenceRun> {
  const project = openersProject();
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
      package: OPENERS,
      technology: 'angular',
      entries: OPENERS_ENTRIES,
      styles: [FACE_SHEET],
      providers: [],
      examples: EXAMPLES,
    });
  } finally {
    removeProject(project);
    await closeRenderTools(tools);
  }
}

/** The run's answers; skips the test on a machine with no browser. */
async function live(t: TestContext): Promise<ReferenceDrawn[] | undefined> {
  shared ??= run();
  const ran = await shared;
  if (ran.state === 'ran') return ran.examples;
  if (ran.why !== 'no browser') assert.fail(`the run did not happen: ${ran.why}`);
  t.skip(NO_BROWSER);
  return undefined;
}

// Failed while the run kept the knob in its empty frame: neither drew an area, and nothing of the
// knob was compared.
test('a part out of flow in a parent that draws no area is stood again behind the parent name, and the run says so; one in a parent with an area keeps its stand', async (t) => {
  const examples = await live(t);
  if (!examples) return;
  const [bare, sized] = examples;
  if (bare?.state !== 'drawn') assert.fail('TinyKnob.1 was not drawn');
  assert.equal(bare.whole, true);
  assert.equal(bare.held, true);
  assert.match(bare.html, /^<wd-frame\b[^>]*>Frame<wd-knob\b/);
  if (sized?.state !== 'drawn') assert.fail('TinyKnob.2 was not drawn');
  assert.equal(sized.whole, true);
  assert.equal(sized.held, undefined);
  assert.doesNotMatch(sized.html, />Frame</);
});

// Failed while only a part that drew nothing alone was held: one that threw alone was refused,
// though the component that draws it gives it all it takes; and while that component was asked for
// it before the page settled: the ward draws the latch a frame after it stands.
test('a part that throws alone is held in the component that draws it; one that component draws none of keeps the words it threw', async (t) => {
  const examples = await live(t);
  if (!examples) return;
  const [, , held, none] = examples;
  if (held?.state !== 'drawn') assert.fail('TinyLatch.1 was not drawn');
  assert.equal(held.whole, true);
  assert.equal(held.held, true);
  assert.match(
    held.html,
    /^<wd-ward\b[\s\S]*<b class="wd-latch__bar">Shut<\/b>[\s\S]*<\/wd-ward>$/,
  );
  // The blind is no original of the latch.
  if (none?.state !== 'refused') assert.fail('TinyLatch.2 was drawn');
  assert.match(none.why, /TINY_WARD/);
});

// Failed while the stand of a component a service draws was mounted as text: the part was nowhere.
test('a part drawn by a component a service draws is its own element in what that service drew', async (t) => {
  const examples = await live(t);
  if (!examples) return;
  const served = examples[4];
  if (served?.state !== 'drawn') assert.fail('TinyLatch.3 was not drawn');
  assert.equal(served.whole, undefined);
  assert.equal(
    served.html.replace(` ${SCOPE_MARK}="TinyLatch"`, () => ''),
    '<wd-latch><b class="wd-latch__bar">Shut</b></wd-latch>',
  );
});

// Failed while what may hold a part took its place for good: the part, drawn alone with no area,
// was refused as no element of the component where the parts that hold it drew none of it.
// The second one failed while it was looked for in the first one's own stand, taken for a part drawn
// at the end of the page: it stayed held, and was refused.
test('a part with no area whose holder draws nothing of it keeps its own stand, and so does the next one of it', async (t) => {
  const examples = await live(t);
  if (!examples) return;
  for (const own of [examples[5], examples[7]]) {
    if (own?.state !== 'drawn') assert.fail('a picker was not drawn');
    assert.equal(own.held, undefined);
    assert.equal(own.html, `<wd-picker ${SCOPE_MARK}="TinyPicker"></wd-picker>`);
  }
});

// Failed while the component was handed as the object itself: its field held nothing to draw.
test('a service that takes an object with a field for a component is given the component in it', async (t) => {
  const examples = await live(t);
  if (!examples) return;
  const toast = examples[6];
  if (toast?.state !== 'drawn') assert.fail('TinyToastShell.1 was not drawn');
  assert.match(toast.html, /__surface">Sent<\/div>/);
});
