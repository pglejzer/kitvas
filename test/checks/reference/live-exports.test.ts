// The read of the plain objects a package exports with the real bundler and a real browser, on a small
// package written into a temporary project: one of plain modules, one whose code does not run, one
// that is not there. Needs Chrome, Edge or Chromium; skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createPlaywrightBrowser } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { packageExports } from '../../../src/checks/app/reference/package-exports.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import { closeRenderTools, renderTools } from '../../helpers/draft/render.ts';
import { tempDir } from '../../helpers/tmp.ts';
import { tempProject } from '../../render/helpers/temp-project.ts';
import { NO_BROWSER } from '../adapters/site.ts';

const MANIFEST = (name: string): string =>
  `{ "name": "${name}", "version": "1.0.0", "type": "module", "main": "index.js" }\n`;

const INDEX = `import { createElement } from 'react';
export const lightTheme = { common: { ink: '#123456', gap: '8px' }, Card: { self: () => ({}) } };
export const Card = () => createElement('p', null, 'Card words');
`;

test("a package's exported objects are read in the page; one that fails to run or to bundle gives none", async (t) => {
  const browser = createPlaywrightBrowser({
    roots: [PLUGIN_ROOT],
    browsersDir: join(tempDir(), 'browsers'),
  });
  try {
    await (await browser.open()).close();
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') return t.skip(NO_BROWSER);
    throw error;
  }
  const project = tempProject(['react', 'react-dom'], {
    'node_modules/tiny/package.json': MANIFEST('tiny'),
    'node_modules/tiny/index.js': INDEX,
    'node_modules/broken/package.json': MANIFEST('broken'),
    'node_modules/broken/index.js': "throw new Error('not here');\n",
  });
  const tools = renderTools();
  t.after(() => closeRenderTools(tools));
  const deps = {
    browser,
    bundler: tools.bundler,
    starter: (name: string) => join(PLUGIN_ROOT, 'client', 'starters', `${name}.ts`),
    makeDir: (path: string) => {
      mkdirSync(path, { recursive: true });
    },
  };
  assert.deepEqual(await packageExports(deps, project, 'tiny'), [
    [
      { path: ['common', 'ink'], value: '#123456' },
      { path: ['common', 'gap'], value: '8px' },
    ],
  ]);
  assert.deepEqual(await packageExports(deps, project, 'broken'), []);
  assert.deepEqual(await packageExports(deps, project, 'absent'), []);
});
