// The reference run of a member the view calls with what no read can know (what another method
// answers, an input), with the real bundler and a real browser: the run keeps each call the
// package's own drawing made of it on the example's own component, what it returned under its
// arguments, and leaves out a call handed a value that is no data. Needs Chrome, Edge or Chromium;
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
import { JOINS, JOINS_ENTRIES, joinsProject } from './helpers/tiny-joins.ts';
import { removeProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

/** An example of the tag, `given` in its opening tag, asked for the calls made of `member`. */
const tagExample = (key: string, given: string, member = 'join'): ReferenceExample => ({
  key,
  markup: `<wd-tag ${SCOPE_MARK}="TinyTag"${given}></wd-tag>`,
  imports: [{ name: 'TinyTag', from: `${JOINS}/tag` }],
  reads: [{ member, fields: [], args: null, as: `${member}(...)`, calls: true }],
});

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file: the tag at rest, then with its input given. */
function runOnce(): Promise<ReferenceRun> {
  shared ??= (async () => {
    const project = joinsProject();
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
        package: JOINS,
        technology: 'angular',
        entries: JOINS_ENTRIES,
        styles: [],
        providers: [],
        examples: [
          tagExample('TinyTag.1', ''),
          tagExample('TinyTag.2', ` [tone]="'quiet'"`),
          tagExample('TinyTag.3', '', 'glue'),
        ],
      });
    } finally {
      removeProject(project);
      await closeRenderTools(tools);
    }
  })();
  return shared;
}

/**
 * The words of the one class attribute in `html`, as a set: the framework adds the class names a
 * class binding answers one by one in its own sorted order, not in the order the binding gave them.
 */
const classesOf = (html: string): Set<string> =>
  new Set(/class="([^"]*)"/.exec(html)?.[1]?.split(' ') ?? []);

/** What the run drew of the example `key`; skips on a machine with no browser. */
async function drawn(
  t: TestContext,
  key: string,
): Promise<Extract<ReferenceDrawn, { state: 'drawn' }> | undefined> {
  const run = await runOnce();
  if (run.state !== 'ran') {
    if (run.why === 'no browser') {
      t.skip(NO_BROWSER);
      return undefined;
    }
    assert.fail(`the run did not happen: ${run.why}`);
  }
  const one = run.examples.find((each) => each.key === key);
  assert.ok(one, `${key} came back`);
  if (one.state !== 'drawn') assert.fail(`${key} was refused: ${one.why}`);
  return one;
}

test('each call the drawing made of the member comes back by its arguments, but one handed no data', async (t) => {
  const one = await drawn(t, 'TinyTag.1');
  if (!one) return;
  // Watching the method changes nothing of what it answers.
  assert.deepEqual(classesOf(one.html), new Set(['wd-tag', 'plain']));
  assert.match(one.html, /data-owner="owned"/);
  // Failed while a member called with an argument that is no literal was never read: the example
  // had no value. The call handed the component itself is left out.
  assert.deepEqual(one.values, { 'join(...)': { '["wd-tag","plain"]': 'wd-tag plain' } });
});

test('an example keeps the calls made on its own component only, with the input it gives', async (t) => {
  const one = await drawn(t, 'TinyTag.2');
  if (!one) return;
  assert.deepEqual(classesOf(one.html), new Set(['wd-tag', 'quiet']));
  // Failed as the first: no value. The first example's call with the input at rest is not here.
  assert.deepEqual(one.values, { 'join(...)': { '["wd-tag","quiet"]': 'wd-tag quiet' } });
});

test('the calls of a function the component holds as a field, on no prototype, come back too', async (t) => {
  const one = await drawn(t, 'TinyTag.3');
  if (!one) return;
  assert.match(one.html, /data-glued="wd-plain"/);
  // Failed while only a method on the class's prototype was watched: a field set on each instance
  // as it is made was never covered, so the example had no value and its copy's class was empty.
  assert.deepEqual(one.values, { 'glue(...)': { '["wd","plain"]': 'wd-plain' } });
});
