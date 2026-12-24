// The reference run of components a parent of the package draws, with the real bundler and a real
// browser, from the examples the compiler writes for them: a tree stands with the definition that
// holds its row, fed its items and given a way to read levels, and the package draws a row for each
// item, the row's own example being the first of them; a grid is given the columns it throws without,
// and the package draws it. Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { angularPackage } from '../../../src/compile/domain/front/angular/front.ts';
import { describeIr } from '../../../src/compile/index.ts';
import type { ReferenceDrawn, ReferenceExample, ReferenceRun } from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { folderSource } from '../../compile/helpers/folder-source.ts';
import { parser } from '../../compile/helpers/tiny-ir.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER } from '../adapters/site.ts';
import { removeProject } from './helpers/tiny-package.ts';
import { ROWS, ROWS_ENTRIES, rowsProject } from './helpers/tiny-rows.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

/** The first example the compiler writes for each of `names`, from the package `project` holds. */
function examplesOf(project: string, names: string[]): ReferenceExample[] {
  const source = folderSource(join(project, 'node_modules', ...ROWS.split('/')));
  const described = describeIr(angularPackage.ir({ source, bases: [] }, parser), () => undefined);
  return names.map((name) => {
    const mount = described.components.find((one) => one.name === name)?.examples[0]?.mount;
    assert.ok(mount, `${name} has an example`);
    return { key: `${name}.1`, markup: mount.markup, imports: mount.imports, reads: mount.reads };
  });
}

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
function runOnce(): Promise<ReferenceRun> {
  shared ??= (async () => {
    const project = rowsProject();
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
        package: ROWS,
        technology: 'angular',
        entries: ROWS_ENTRIES,
        styles: [],
        providers: [],
        examples: examplesOf(project, ['TinyTree', 'TinyGrid', 'TinyRow']),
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

test('a component drawn from a definition is drawn by the package with a row for each item', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html } = drawn(ran, 'TinyTree.1');
  assert.match(html, /^<wd-tree\b[^>]*data-kv-scope="TinyTree"/);
  assert.match(
    html,
    /<wd-row\b[^>]*>Tiny row 1<\/wd-row>[\s\S]*<wd-row\b[^>]*>Tiny row 2<\/wd-row>[\s\S]*<wd-row\b[^>]*>Tiny row 3<\/wd-row>/,
  );
});

// Failed while the part was read alone in what its parent drew: what the parent's code wrote on it
// (its place among the items, the focus it gives the first) stood in its original, which its copy
// alone never draws.
test('the part a definition draws stands in its parent on the definition, its root marked: the run holds it whole, one for each item', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html, whole } = drawn(ran, 'TinyRow.1');
  assert.equal(whole, true);
  assert.match(html, /^<wd-tree\b/);
  const rows = html.match(/<wd-row\b[^>]*\bdata-kv-scope="TinyRow"[^>]*>Tiny row 1<\/wd-row>/g);
  assert.equal(rows?.length, 3, html);
  assert.match(html, /<wd-row\b[^>]*\brole="treeitem"/);
});

test('a component given the input it throws without when it starts is drawn by the package', async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const { html } = drawn(ran, 'TinyGrid.1');
  assert.match(html, /^<wd-grid\b[^>]*><div class="wd-grid__cells">Tiny grid<\/div><\/wd-grid>$/);
});
