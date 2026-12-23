// `inspectPage` keeps a page whose example answered, shown or failed, and closes one with no mark.
// Skips without a browser.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { KeptPages } from '../../../../src/checks/adapters/browser/kept-pages.ts';
import { keepPages } from '../../../../src/checks/adapters/browser/kept-pages.ts';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { inspectPage } from '../../../../src/checks/adapters/browser/playwright-inspect.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER } from '../site.ts';

const TEST_MS = 120_000;

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;

let browser: PlaywrightBrowser | undefined;

before(async () => {
  const { chromium } = await loadDep<Playwright>('playwright-core', [PLUGIN_ROOT]);
  for (const { channel } of CANDIDATES) {
    try {
      browser = await chromium.launch(channel ? { channel, headless: true } : { headless: true });
      return;
    } catch {
      // Not on this machine: try the next one.
    }
  }
});

after(async () => {
  await browser?.close();
});

/** What `keep` said of each result of the pages used through it. */
function recording(): { kept: KeptPages; verdicts: boolean[] } {
  const inner = keepPages();
  const verdicts: boolean[] = [];
  const kept: KeptPages = {
    use: (key, open, work, keep) =>
      inner.use(key, open, work, (result) => {
        const verdict = keep(result);
        verdicts.push(verdict);
        return verdict;
      }),
  };
  return { kept, verdicts };
}

async function verdictOf(html: string): Promise<boolean | undefined> {
  const page = join(tempDir('kitvas-inspect-keep-'), 'example.html');
  writeFileSync(page, html);
  const { kept, verdicts } = recording();
  const look = {
    page,
    search: '?example=Card.1',
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
  };
  await inspectPage(browser as PlaywrightBrowser, kept, look, '');
  return verdicts[0];
}

test('a page whose example failed is kept, one with no mark is not', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const failed = await verdictOf(
    '<!doctype html><html data-example="failed"><body><div id="root">x</div></body></html>',
  );
  assert.equal(failed, true);
  const shown = await verdictOf(
    '<!doctype html><html data-example="shown"><body><div id="root">x</div></body></html>',
  );
  assert.equal(shown, true);
  const none = await verdictOf('<!doctype html><html><body><div id="root">x</div></body></html>');
  assert.equal(none, false);
});
