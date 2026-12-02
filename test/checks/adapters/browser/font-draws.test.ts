// `fontDraws` in a real page, as `page.evaluate` runs it once the page's fonts are ready: a family
// the page loaded draws, one nobody has does not, and a generic family always does. The loaded
// face is a font file of the repo under an invented family name. Skips without a browser.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fontDraws } from '../../../../src/checks/adapters/browser/font-draws.ts';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../site.ts';

const TEST_MS = 120_000;

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;

const FACE = join(PLUGIN_ROOT, 'kits', 'kitvas-ui', 'fonts', 'figtree-latin-wght-normal.woff2');

/** A page whose text is set in `Fixture Face`, loaded from the repo's file. */
const PAGE = [
  '<!doctype html><html><head><style>',
  `@font-face { font-family: "Fixture Face"; src: url(data:font/woff2;base64,${readFileSync(FACE).toString('base64')}) format("woff2"); }`,
  'p { font-family: "Fixture Face", serif; }',
  '</style></head><body><p>Sample text</p></body></html>',
].join('\n');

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

/** What `fontDraws` answers for each family on the page; undefined without a browser. */
async function draws(families: string[]): Promise<boolean[] | undefined> {
  if (browser === undefined) return undefined;
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.setContent(PAGE);
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    const answers: boolean[] = [];
    for (const family of families) answers.push(await page.evaluate(fontDraws, family));
    return answers;
  } finally {
    await context.close();
  }
}

test('an installed family draws, an invented one does not', { timeout: TEST_MS }, async (t) => {
  const answers = await draws(['Fixture Face', 'Kitvas Invented Face']);
  if (answers === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(answers, [true, false]);
});

test('a generic family always draws', { timeout: TEST_MS }, async (t) => {
  const generic = [
    'serif',
    'sans-serif',
    'monospace',
    'system-ui',
    'cursive',
    'fantasy',
    'math',
    'emoji',
    'fangsong',
    'ui-monospace',
    'ui-sans-serif',
    // The vendor names of `system-ui`, which a stack puts first to fall through elsewhere.
    '-apple-system',
    'BlinkMacSystemFont',
  ];
  const answers = await draws(generic);
  if (answers === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(
    answers,
    generic.map(() => true),
  );
});
