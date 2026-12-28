// The reference run of a part whose parent puts no element of it in the page and draws what the
// part's own view holds, with the real bundler and a real browser: the root the mount marks is not
// in the page, and an element the parent drew holds the part's instance. The part is held whole:
// its original is the parent as drawn, read on that element. A part held by the component whose
// template draws it is looked for in what that component drew first. The package is the invented one of
// `helpers/tiny-opened-by-code.ts`. Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { SCOPE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import type { ReferenceExample, ReferenceRun } from '../../../src/kit/index.ts';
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

const imported = (...names: string[]): ReferenceExample['imports'] =>
  names.map((name) => ({ name, from: OPENERS_ENTRIES[0] ?? '' }));

/** A strip in its grid, as the compiler mounts it: the strip's own element carries the mark. */
const STRIP: ReferenceExample = {
  key: 'TinyStrip.1',
  markup: `<wd-grid><wd-strip label="First" ${SCOPE_MARK}="TinyStrip"></wd-strip></wd-grid>`,
  imports: imported('TinyStrip', 'TinyGrid'),
  reads: [{ member: 'label', fields: [], args: null, as: 'label' }],
};

/** An awning whose code draws slats at the end of the page as it starts. */
const AWNING: ReferenceExample = {
  key: 'TinyAwning.1',
  markup: `<wd-awning ${SCOPE_MARK}="TinyAwning"></wd-awning>`,
  imports: imported('TinyAwning'),
  reads: [],
};

/** Slats that draw nothing alone, held by the blind whose template draws them. */
const SLATS: ReferenceExample = {
  key: 'TinySlats.1',
  markup: `<div wdSlats ${SCOPE_MARK}="TinySlats"></div>`,
  imports: imported('TinySlats'),
  reads: [],
  held: { markup: '<wd-blind></wd-blind>', imports: imported('TinySlats', 'TinyBlind') },
};

/** Slats held in a part that draws none in it: only what stands at the page's end holds some. */
const STRAY: ReferenceExample = {
  ...SLATS,
  key: 'TinySlats.2',
  held: { markup: '<wd-awning></wd-awning>', imports: imported('TinySlats', 'TinyAwning') },
};

/** Slats on a template the blind does not draw, beside those its own template draws. */
const UNDRAWN: ReferenceExample = {
  key: 'TinySlats.3',
  markup: `<wd-blind><ng-template><div wdSlats ${SCOPE_MARK}="TinySlats"></div></ng-template></wd-blind>`,
  imports: imported('TinySlats', 'TinyBlind'),
  reads: [{ member: 'marks', fields: [], args: null, as: 'marks' }],
};

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
const runOnce = (): Promise<ReferenceRun> => {
  shared ??= run();
  return shared;
};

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
      examples: [STRIP, AWNING, SLATS, STRAY, UNDRAWN],
    });
  } finally {
    removeProject(project);
    await closeRenderTools(tools);
  }
}

// Failed while only a root on the page, or a part that draws nothing, was held whole: the strip's
// root is not in the page and its cell draws, so the cell alone came back as its original, marked
// as the strip, which no copy of the strip standing alone draws.
test('a part whose parent draws only what its view holds, and no element of it, is held whole: its original is that parent, read on what holds its instance', async (t: TestContext) => {
  const ran = await runOnce();
  if (ran.state !== 'ran') {
    if (ran.why === 'no browser') return t.skip(NO_BROWSER);
    assert.fail(`the run did not happen: ${ran.why}`);
  }
  const [strip] = ran.examples;
  assert.ok(strip, 'TinyStrip.1 came back');
  if (strip.state !== 'drawn') assert.fail(`TinyStrip.1 was refused: ${strip.why}`);
  assert.equal(strip.whole, true);
  assert.match(strip.html, /^<wd-grid\b[\s\S]*<\/wd-grid>$/);
  assert.match(strip.html, /<b class="wd-strip__cell">First<\/b>/);
  // The grid never put the strip's own element in the page, so no element carries the mark.
  assert.doesNotMatch(strip.html, /<wd-strip[\s>]|data-kv-scope/);
  // Read on the cell, which holds the strip's instance.
  assert.deepEqual(strip.values, { label: 'First' });
});

test('a part held by the component whose template draws it is read there, not in what another example drew', async (t: TestContext) => {
  const ran = await runOnce();
  if (ran.state !== 'ran') {
    if (ran.why === 'no browser') return t.skip(NO_BROWSER);
    assert.fail(`the run did not happen: ${ran.why}`);
  }
  const slats = ran.examples.find((one) => one.key === 'TinySlats.1');
  if (slats?.state !== 'drawn') assert.fail('TinySlats.1 was refused');
  // Failed while the first such part of the whole page was taken: the awning's slats came back.
  assert.equal(slats.whole, true);
  assert.match(slats.html, /^<wd-blind\b[\s\S]*<\/wd-blind>$/);
  assert.doesNotMatch(slats.html, /Stray/);
});

// Failed while the first instance in what holds the part was read: the marks the blind gives its own
// slats came back as those of the slats that were not drawn.
test('a marked part that is not drawn takes no value of another instance beside it', async (t: TestContext) => {
  const ran = await runOnce();
  if (ran.state !== 'ran') {
    if (ran.why === 'no browser') return t.skip(NO_BROWSER);
    assert.fail(`the run did not happen: ${ran.why}`);
  }
  const undrawn = ran.examples.find((one) => one.key === 'TinySlats.3');
  if (undrawn?.state !== 'drawn') assert.fail('TinySlats.3 was refused');
  assert.equal(undrawn.whole, true);
  assert.match(undrawn.html, /<span class="wd-slats__mark">One<\/span>/);
  assert.deepEqual(undrawn.values, {});
});

test('a part held in one that draws none of it there is the part alone, as another drew it, and says it was held', async (t: TestContext) => {
  const ran = await runOnce();
  if (ran.state !== 'ran') {
    if (ran.why === 'no browser') return t.skip(NO_BROWSER);
    assert.fail(`the run did not happen: ${ran.why}`);
  }
  const stray = ran.examples.find((one) => one.key === 'TinySlats.2');
  if (stray?.state !== 'drawn') assert.fail('TinySlats.2 was refused');
  assert.match(stray.html, /Stray/);
  assert.equal(stray.whole, undefined);
  // Failed while the answer did not say so: nothing told its copy that another gave it its values.
  assert.equal(stray.held, true);
});
