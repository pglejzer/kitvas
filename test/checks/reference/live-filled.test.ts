// The reference run of a part out of flow in a parent that takes text, with the real bundler and a
// real browser: stood in its parent with nothing beside it, the parent draws no area and the part,
// as high as the parent, none either. The run stands it again as its mount holds it behind the
// parent's name (`held`), and says so; where the parent draws an area, it keeps its stand. The
// package is the invented one of `helpers/tiny-opened-by-code.ts`. Needs Chrome, Edge or Chromium;
// skips when none starts.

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

const IMPORTS = ['TinyKnob', 'TinyFrame'].map((name) => ({ name, from: OPENERS_ENTRIES[0] ?? '' }));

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

/** The run of a bare frame's knob and of a frame with a height of its own. */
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
      examples: [knob('TinyKnob.1', ''), knob('TinyKnob.2', ' style="height: 10px"')],
    });
  } finally {
    removeProject(project);
    await closeRenderTools(tools);
  }
}

// Failed while the run kept the knob in its empty frame: neither drew an area, and nothing of the
// knob was compared.
test('a part out of flow in a parent that draws no area is stood again behind the parent name, and the run says so; one in a parent with an area keeps its stand', async (t: TestContext) => {
  const ran = await run();
  if (ran.state !== 'ran') {
    if (ran.why === 'no browser') return t.skip(NO_BROWSER);
    assert.fail(`the run did not happen: ${ran.why}`);
  }
  const [bare, sized] = ran.examples;
  if (bare?.state !== 'drawn') assert.fail('TinyKnob.1 was not drawn');
  assert.equal(bare.whole, true);
  assert.equal(bare.held, true);
  assert.match(bare.html, /^<wd-frame\b[^>]*>Frame<wd-knob\b/);
  if (sized?.state !== 'drawn') assert.fail('TinyKnob.2 was not drawn');
  assert.equal(sized.whole, true);
  assert.equal(sized.held, undefined);
  assert.doesNotMatch(sized.html, />Frame</);
});
