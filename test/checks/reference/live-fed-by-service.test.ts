// The reference run of a component that draws only what a service's stream hands it, with the real
// bundler and a real browser: marked with the service, the method that feeds the stream and what it
// is given, the run calls that method once the example stands, with the example's text, or with an
// object of that text and the example's own element, and what the component drew is the original,
// without the run's marks. Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { FEED_MARK, SCOPE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import type { ReferenceDrawn, ReferenceExample, ReferenceRun } from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER } from '../adapters/site.ts';
import { FED, FED_ENTRIES, fedProject } from './helpers/tiny-fed.ts';
import { removeProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

const FROM = FED_ENTRIES[0] ?? '';

/** The example of `name` on `tag`, marked with what feeds it, as the compiler mounts it. */
const example = (name: string, tag: string, feed: Record<string, unknown>): ReferenceExample => ({
  key: `${name}.1`,
  markup: `<${tag} ${FEED_MARK}='${JSON.stringify({ name: `${name}s`, from: FROM, ...feed })}' ${SCOPE_MARK}="${name}"></${tag}>`,
  imports: [{ name, from: FROM }],
  reads: [],
});

const EXAMPLES: ReferenceExample[] = [
  example('TinyNote', 'wd-note', { method: 'say', given: 'text', text: 'Tiny note' }),
  example('TinyAsk', 'wd-ask', {
    method: 'ask',
    given: { question: 'text', anchor: 'element' },
    text: 'Tiny ask',
  }),
];

let shared: Promise<ReferenceRun> | undefined;

/** The one run of every test of this file. */
function runOnce(): Promise<ReferenceRun> {
  shared ??= (async () => {
    const project = fedProject();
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
        package: FED,
        technology: 'angular',
        entries: FED_ENTRIES,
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

/** The markup the run drew of `key`; fails when it refused it. */
function drawnOf(ran: Ran, key: string): string {
  const one: ReferenceDrawn | undefined = ran.examples.find((each) => each.key === key);
  assert.ok(one, `${key} came back`);
  if (one.state !== 'drawn') assert.fail(`${key} was refused: ${one.why}`);
  return one.html;
}

// Failed while nothing called the service: the note stood empty, and its original drew nothing.
test("a stream fed with a text: the service's method is given the example's text, and the root is what it drew", async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const html = drawnOf(ran, 'TinyNote.1');
  assert.match(
    html,
    /^<wd-note\b[^>]*\bdata-kv-scope="TinyNote"[^>]*>[\s\S]*<p class="wd-note__line">Tiny note<\/p>[\s\S]*<\/wd-note>$/,
  );
  assert.doesNotMatch(html, /data-kv-feed|data-kv-opened/);
});

test("a stream fed with an object: its text members hold the example's text and its element member the example's own element", async (t) => {
  const ran = await live(t);
  if (!ran) return;

  const html = drawnOf(ran, 'TinyAsk.1');
  assert.match(html, /<p class="wd-ask__question" data-wd-on="wd-ask">Tiny ask<\/p>/);
  assert.doesNotMatch(html, /data-kv-feed|data-kv-opened/);
});
