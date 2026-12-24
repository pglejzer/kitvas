// The reference run of a part whose parent puts no element of it in the page and draws what the
// part's own view holds, with the real bundler and a real browser: the root the mount marks is not
// in the page, and an element the parent drew holds the part's instance. The part is held whole:
// its original is the parent as drawn, read on that element. The package is the invented one of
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

/** A strip in its grid, as the compiler mounts it: the strip's own element carries the mark. */
const STRIP: ReferenceExample = {
  key: 'TinyStrip.1',
  markup: `<wd-grid><wd-strip label="First" ${SCOPE_MARK}="TinyStrip"></wd-strip></wd-grid>`,
  imports: ['TinyStrip', 'TinyGrid'].map((name) => ({ name, from: OPENERS_ENTRIES[0] ?? '' })),
  reads: [{ member: 'label', fields: [], args: null, as: 'label' }],
};

/** The run of the one example. */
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
      examples: [STRIP],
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
  const ran = await run();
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
