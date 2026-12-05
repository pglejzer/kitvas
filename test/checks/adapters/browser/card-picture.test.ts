// The start page's picture of a version, written by a real visit: the top 1280 × 1050 of the page
// at half size, as WebP. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { CARD_PICTURE } from '../../../../src/checks/index.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 120_000;

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;

let session: BrowserSession | undefined;
let reader: PlaywrightBrowser | undefined;
const dir = tempDir('kitvas-card-');

before(async () => {
  session = await openSession();
  const { chromium } = await loadDep<Playwright>('playwright-core', [PLUGIN_ROOT]);
  for (const { channel } of CANDIDATES) {
    try {
      reader = await chromium.launch(channel ? { channel, headless: true } : { headless: true });
      return;
    } catch {
      // Not on this machine: try the next one.
    }
  }
});

after(async () => {
  await session?.close();
  await reader?.close();
});

/** A page 1280 wide whose body is `height` px tall, written to a file. */
function pageFile(name: string, height: number): string {
  const file = join(dir, name);
  writeFileSync(
    file,
    `<!doctype html><html><body style="margin:0"><div id="root"><div style="height:${height}px;background:#fc0"></div></div></body></html>`,
  );
  return file;
}

async function visitCard(page: string, card: string | null) {
  assert.ok(session);
  return session.visit({
    page,
    state: 'filled',
    width: CARD_PICTURE.width,
    height: 900,
    screenshot: null,
    card,
    passes: [],
    options: {},
  });
}

/** The size the browser decodes a WebP file to. */
async function sizeOf(file: string): Promise<{ width: number; height: number }> {
  assert.ok(reader);
  const page = await reader.newPage();
  try {
    const url = `data:image/webp;base64,${readFileSync(file).toString('base64')}`;
    await page.setContent('<img id="shot">');
    return await page.evaluate(async (source) => {
      const image = document.getElementById('shot') as HTMLImageElement;
      image.src = source;
      await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    }, url);
  } finally {
    await page.close();
  }
}

test('the card picture is the top of the page at half size, as WebP', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined || reader === undefined) return t.skip(NO_BROWSER);
  const card = join(dir, 'tall', 'build', 'shots', CARD_PICTURE.file);
  await visitCard(pageFile('tall.html', 3000), card);
  assert.deepEqual(await sizeOf(card), { width: 640, height: 525 });
  const header = readFileSync(card).subarray(0, 12);
  assert.equal(header.subarray(0, 4).toString(), 'RIFF');
  assert.equal(header.subarray(8, 12).toString(), 'WEBP');
});

test('a page shorter than 1050 px still gives a 640 × 525 picture', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined || reader === undefined) return t.skip(NO_BROWSER);
  const card = join(dir, 'short', 'build', 'shots', CARD_PICTURE.file);
  await visitCard(pageFile('short.html', 400), card);
  assert.deepEqual(await sizeOf(card), { width: 640, height: 525 });
});

test('a visit with card null writes no picture', { timeout: TEST_MS }, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  mkdirSync(join(dir, 'none'), { recursive: true });
  const card = join(dir, 'none', CARD_PICTURE.file);
  await visitCard(pageFile('none.html', 400), null);
  assert.equal(existsSync(card), false);
});
