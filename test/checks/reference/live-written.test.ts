// The reference run with the real bundler and a real browser, over an invented package that gives
// its look only as it runs: its provider function takes a theme and a service of it writes the
// theme into the page as a sheet of its own. The run makes the provider's call as the project's own
// code makes it, and hands back the sheets the package wrote apart from the framework's. Needs
// Chrome, Edge or Chromium; the tests skip when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { type ReferenceRunDeps, referenceRun } from '../../../src/checks/app/reference-run.ts';
import { SCOPE_MARK } from '../../../src/checks/domain/kit/original-page.ts';
import { createProjectFiles } from '../../../src/kit/adapters/project-files.ts';
import { projectProviderCalls } from '../../../src/kit/app/project-calls.ts';
import type { AngularRequest, ReferenceRun } from '../../../src/kit/index.ts';
import { PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, projectStylesOf, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { NO_BROWSER } from '../adapters/site.ts';
import { removeProject, TINY, TINY_THEME_ENTRY, tinyProject } from './helpers/tiny-package.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const STARTER = join(PLUGIN_ROOT, 'client', 'starters', 'angular.ts');

/** The project's own code: the provider called with a theme from a file beside it and a constant. */
const PROJECT_FILES = {
  'src/ink.ts': "export const Ink: string = 'rgb(1, 2, 3)';\n",
  'src/app.config.ts': [
    `import { provideTinyTheme } from '${TINY_THEME_ENTRY}';`,
    "import { Ink } from './ink';",
    '',
    'const depth: number = 2;',
    '',
    'export const config = provideTinyTheme({ theme: { ink: Ink, depth } });',
    '',
  ].join('\n'),
};

type Live = { asked: AngularRequest; called: ReferenceRun; bare: ReferenceRun };

let shared: Promise<Live> | undefined;

/** One project run twice, once for every test: with the project's call, then with none. */
function runBoth(): Promise<Live> {
  shared ??= (async () => {
    const project = tinyProject(PROJECT_FILES);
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
      const asked: AngularRequest = {
        project,
        package: TINY,
        technology: 'angular',
        entries: [TINY_THEME_ENTRY],
        styles: [],
        providers: projectProviderCalls(createProjectFiles(project), project, TINY),
        examples: [
          {
            key: 'TinySwatch.1',
            markup: `<wd-swatch ${SCOPE_MARK}="TinySwatch"></wd-swatch>`,
            imports: [{ name: 'TinySwatch', from: TINY_THEME_ENTRY }],
            reads: [],
          },
        ],
      };
      const called = await referenceRun(deps, asked);
      const bare = await referenceRun(deps, { ...asked, providers: [] });
      return { asked, called, bare };
    } finally {
      removeProject(project);
      await closeRenderTools(tools);
    }
  })();
  return shared;
}

type Ran = Extract<ReferenceRun, { state: 'ran' }>;

/** Both runs' answers; skips the test on a machine with no browser. */
async function live(t: TestContext): Promise<{ called: Ran; bare: Ran; all: Live } | undefined> {
  const all = await runBoth();
  const { called, bare } = all;
  if (called.state === 'ran' && bare.state === 'ran') return { called, bare, all };
  const why = called.state === 'not-run' ? called.why : bare.state === 'not-run' ? bare.why : '';
  if (why === 'no browser') {
    t.skip(NO_BROWSER);
    return undefined;
  }
  assert.fail(`the run did not happen: ${why}`);
}

test("the sheet the package's code wrote comes back among its own, with the theme the project's call gives", async (t) => {
  const got = await live(t);
  if (!got) return;

  assert.deepEqual(
    got.all.asked.providers.map((one) => one.name),
    ['provideTinyTheme'],
  );
  // Failed while the run called the provider with no argument and answered no sheets of its own:
  // the ink is the preset's, from the file beside the call, and the depth the file's constant.
  assert.deepEqual(got.called.written, [':root{--wd-ink:rgb(1, 2, 3);--wd-depth:2px}']);
});

test("the sheet the framework adds for a component is none of the package's own", async (t) => {
  const got = await live(t);
  if (!got) return;

  // The whole style text of the run holds both; the package's own holds only what its code wrote.
  assert.match(got.called.css, /wd-swatch__chip/);
  assert.match(got.called.css, /--wd-ink/);
  assert.ok(!got.called.written.join('\n').includes('wd-swatch__chip'), got.called.written.join());
});

test('a provider the project does not call runs with no argument', async (t) => {
  const got = await live(t);
  if (!got) return;

  // What the function gives with no argument: the theme that sets nothing.
  assert.deepEqual(got.bare.written, [':root{--wd-ink:unset;--wd-depth:0px}']);
});
