// `MOTION_OFF` in a real page: a control's native parts (a range input's thumb and track) are pseudo-elements `*` does not match, and a transition on them reads at its end value
// the frame the pointer is over the control, as one on an element does. The page and its controls
// are invented. Skips without a browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { MOTION_OFF } from '../../../../src/checks/adapters/facts/playwright-states.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../site.ts';

const TEST_MS = 120_000;

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;

const PAGE = [
  '<!doctype html><html><head><style>',
  'body { margin: 0 }',
  // A range input is as high as its thumb or its track: its box shows what the part's height is.
  'input { appearance: none; display: block; width: 200px; margin: 0; padding: 0 }',
  '#thumb::-webkit-slider-thumb { appearance: none; width: 10px; height: 10px; transition: height 1s }',
  '#thumb:hover::-webkit-slider-thumb { height: 30px }',
  '#track::-webkit-slider-thumb { appearance: none; width: 0; height: 0 }',
  '#track::-webkit-slider-runnable-track { height: 4px; transition: height 1s }',
  '#track:hover::-webkit-slider-runnable-track { height: 20px }',
  '</style></head><body><input id="thumb" type="range"><input id="track" type="range"></body></html>',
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

/** The height of the control `selector`, in the frame the pointer is over it. */
async function heightOver(selector: string): Promise<number | undefined> {
  if (browser === undefined) return undefined;
  const context = await browser.newContext();
  try {
    const page = await context.newPage();
    await page.setContent(PAGE);
    await page.addStyleTag({ content: MOTION_OFF });
    await page.hover(selector);
    return await page.evaluate(
      (at) => document.querySelector(at)?.getBoundingClientRect().height ?? 0,
      selector,
    );
  } finally {
    await context.close();
  }
}

test("a range input's thumb is read at its hover size at once", { timeout: TEST_MS }, async (t) => {
  const height = await heightOver('#thumb');
  if (height === undefined) return t.skip(NO_BROWSER);
  assert.equal(height, 30);
});

test("a range input's track is read at its hover size at once", { timeout: TEST_MS }, async (t) => {
  const height = await heightOver('#track');
  if (height === undefined) return t.skip(NO_BROWSER);
  assert.equal(height, 20);
});
