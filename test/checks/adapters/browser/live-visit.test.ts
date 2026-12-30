// The browser checks on a page that reloads or goes elsewhere by itself. Needs Chrome, Edge or
// Chromium; a test skips when none starts.

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { type BrowserResult, browserChecks } from '../../../../src/checks/app/browser-checks.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { t as translate } from '../../../helpers/draft/checks.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER } from '../site.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

const MOVES = [
  ['reloads after each load', 'setTimeout(() => location.reload(), 300);'],
  [
    'goes to another address',
    "if (!location.search.includes('done')) setTimeout(() => { location.href = '?state=done'; }, 700);",
  ],
] as const;

for (const [what, script] of MOVES) {
  // Failed while a visit's page could leave: the check threw, or a width was not measured.
  test(`a page that ${what} is measured at every width`, { timeout: 120_000 }, async (t) => {
    const versionDir = tempDir('kitvas-moves-');
    mkdirSync(join(versionDir, 'build', 'html'), { recursive: true });
    writeFileSync(
      join(versionDir, 'build', 'html', 'index.html'),
      `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Paying</title></head>
      <body><div id="root"><main data-ks="a:main"><h1>Paying</h1></main></div>
      <script>${script}</script></body></html>`,
    );
    let result: BrowserResult;
    try {
      result = await browserChecks(browser, {
        versionDir,
        states: ['filled'],
        ids: [],
        sources: [],
        catalog: [],
        deep: false,
        screen: null,
        baseline: 'filled',
        defaultState: 'filled',
        pages: 4,
        t: translate,
      });
    } catch (error) {
      if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') {
        return t.skip(NO_BROWSER);
      }
      throw error;
    }
    assert.deepEqual(result.unmeasured, []);
    assert.deepEqual(
      result.visits.map((visit) => visit.seen.width),
      [390, 1280, 600, 768, 1024, 1920],
    );
  });
}
