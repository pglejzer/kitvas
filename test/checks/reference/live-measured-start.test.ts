// The reference run of what a package's code sets before the first draw, with the real bundler and
// a real browser, asked what the compiler's mount asks: a list of objects of a class that the view
// hands to a component it draws comes back as data with the fields that component's drawing reads;
// a state the code sets when it starts comes back as it was set; and a member of the component it
// draws, which that component's code works out from what it is given there, is read on that
// component's instance. Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { angularPackage } from '../../../src/compile/domain/front/angular/front.ts';
import { describeIr } from '../../../src/compile/index.ts';
import type { ReferenceExample, ReferenceRun } from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { folderSource } from '../../compile/helpers/folder-source.ts';
import { parser } from '../../compile/helpers/tiny-ir.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER } from '../adapters/site.ts';
import { removeProject } from './helpers/tiny-package.ts';
import { WEEKS, WEEKS_ENTRIES, weeksProject } from './helpers/tiny-weeks.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

/** The first example the compiler writes for the weeks, from the package `project` holds. */
function weeksExample(project: string): ReferenceExample {
  const source = folderSource(join(project, 'node_modules', ...WEEKS.split('/')));
  const described = describeIr(angularPackage.ir({ source, bases: [] }, parser), () => undefined);
  const mount = described.components.find((one) => one.name === 'TinyWeeks')?.examples[0]?.mount;
  assert.ok(mount, 'TinyWeeks has an example');
  return { key: 'TinyWeeks.1', markup: mount.markup, imports: mount.imports, reads: mount.reads };
}

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
function runOnce(): Promise<ReferenceRun> {
  shared ??= (async () => {
    const project = weeksProject();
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
        package: WEEKS,
        technology: 'angular',
        entries: WEEKS_ENTRIES,
        styles: [],
        providers: [],
        examples: [weeksExample(project)],
      });
    } finally {
      removeProject(project);
      await closeRenderTools(tools);
    }
  })();
  return shared;
}

/** What the package's instance held in the weeks' example; skips on a machine with no browser. */
async function held(t: TestContext): Promise<Record<string, unknown> | undefined> {
  const run = await runOnce();
  if (run.state !== 'ran') {
    if (run.why === 'no browser') {
      t.skip(NO_BROWSER);
      return undefined;
    }
    assert.fail(`the run did not happen: ${run.why}`);
  }
  const one = run.examples.find((each) => each.key === 'TinyWeeks.1');
  assert.ok(one, 'TinyWeeks.1 came back');
  if (one.state !== 'drawn') assert.fail(`TinyWeeks.1 was refused: ${one.why}`);
  return one.values;
}

test('a list of objects of a class, handed to a component that draws it, comes back with the fields that component reads', async (t) => {
  const values = await held(t);
  if (!values) return;
  // Each cell's date is left out: no drawing reads it.
  assert.deepEqual(values._weeks, [[{ label: '1' }, { label: '2' }]]);
});

test('a state the code sets when it starts comes back as it was set', async (t) => {
  const values = await held(t);
  if (!values) return;
  assert.equal(values._title, 'May');
});

test("a member the drawn component's code works out from what it is given is read on its instance", async (t) => {
  const values = await held(t);
  if (!values) return;
  assert.equal(values['TinyWeekBody._pad'], '7%');
});
