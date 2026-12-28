// The reference run of a part that stands on a named template of a container that takes no content,
// of a component that takes a service an application gives, and of one with no selector, with the
// real bundler and a real browser: the container draws the part where its view draws that template,
// the example's own component gives the service, and its own selector is not the framework's
// default one. The package is the invented one of `helpers/tiny-grids.ts`. Needs
// Chrome, Edge or Chromium; skips when none starts.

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
import { GRIDS, GRIDS_ENTRIES, gridsProject } from './helpers/tiny-grids.ts';
import { removeProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

const imported = (...names: string[]): ReferenceExample['imports'] =>
  names.map((name) => ({ name, from: GRIDS_ENTRIES[0] ?? '' }));

/** A mark in its grid, as the compiler mounts it: on the template the grid draws. */
const MARK: ReferenceExample = {
  key: 'TinySortMark.1',
  markup: `<wd-grid><ng-template #head><div wdSortMark ${SCOPE_MARK}="TinySortMark">Sort mark</div></ng-template></wd-grid>`,
  imports: imported('TinySortMark', 'TinyGrid'),
  reads: [],
};

/** The mark as the grid's content, which the grid does not draw. */
const MARK_AS_CONTENT: ReferenceExample = {
  key: 'TinySortMark.2',
  markup: `<wd-grid><div wdSortMark ${SCOPE_MARK}="TinySortMark">Sort mark</div></wd-grid>`,
  imports: imported('TinySortMark', 'TinyGrid'),
  reads: [],
};

/** A toast with the service its class takes, and one with none. */
const TOAST: ReferenceExample = {
  key: 'TinyToast.1',
  markup: `<wd-toast ${SCOPE_MARK}="TinyToast"></wd-toast>`,
  imports: imported('TinyToast'),
  reads: [],
  provides: imported('TinyNotices'),
};
const TOAST_ALONE: ReferenceExample = { ...TOAST, key: 'TinyToast.2', provides: [] };

/** An icon with no selector, in the element the framework names it by. */
const ICON: ReferenceExample = {
  key: 'TinyIcon.1',
  markup: `<ng-component ${SCOPE_MARK}="TinyIcon"></ng-component>`,
  imports: imported('TinyIcon'),
  reads: [],
};

/** The run of the five examples. */
async function run(): Promise<ReferenceRun> {
  const project = gridsProject();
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
      package: GRIDS,
      technology: 'angular',
      entries: GRIDS_ENTRIES,
      styles: [],
      providers: [],
      examples: [MARK, MARK_AS_CONTENT, TOAST, TOAST_ALONE, ICON],
    });
  } finally {
    removeProject(project);
    await closeRenderTools(tools);
  }
}

test('a part on a named template is drawn by its container, a service an application gives is given by the example, and one with no selector is drawn', async (t: TestContext) => {
  const ran = await run();
  if (ran.state !== 'ran') {
    if (ran.why === 'no browser') return t.skip(NO_BROWSER);
    assert.fail(`the run did not happen: ${ran.why}`);
  }
  const [mark, asContent, toast, alone, icon] = ran.examples;
  assert.ok(mark && asContent && toast && alone && icon, 'the five examples came back');
  // The grid drew the template in its head, with the mark: held whole, in the grid.
  if (mark.state !== 'drawn') assert.fail(`TinySortMark.1 was refused: ${mark.why}`);
  assert.equal(mark.whole, true);
  assert.match(mark.html, /^<wd-grid\b[\s\S]*wd-grid__head[\s\S]*Sort mark[\s\S]*<\/wd-grid>$/);
  // As the grid's content it is never drawn: the stand the compiler wrote before.
  assert.doesNotMatch(asContent.state === 'drawn' ? asContent.html : '', /Sort mark/);
  // Failed while the example's component gave nothing: the package found no provider of the
  // service, in its own words.
  if (toast.state !== 'drawn') assert.fail(`TinyToast.1 was refused: ${toast.why}`);
  assert.match(toast.html, /<p class="wd-toast__text">Saved<\/p>/);
  // With no service given, the package refuses it.
  assert.equal(alone.state, 'refused');
  // Failed while the example's own component had no selector either: both matched its element.
  if (icon.state !== 'drawn') assert.fail(`TinyIcon.1 was refused: ${icon.why}`);
  assert.match(icon.html, /<i class="wd-icon"><\/i>/);
});
