// The start page's picture of a version, written by a real visit: the top 1280 × 1050 of the page
// at half size, as WebP, and a small one of each section beside it. Skips when this machine has no
// browser.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { sectionPictures } from '../../../../src/checks/adapters/browser/card-picture.ts';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { CARD_PICTURE, SECTION_PICTURE } from '../../../../src/checks/index.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { node } from '../../rules/facts.ts';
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

async function visitCard(page: string, card: string | null, cards?: string) {
  assert.ok(session);
  return session.visit({
    page,
    state: 'filled',
    width: CARD_PICTURE.width,
    height: 900,
    screenshot: null,
    card,
    ...(cards === undefined ? {} : { cards }),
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

test('a section picture is cut from the top of the outermost element, never scaled up', () => {
  const nodes = [
    node({ ks: 'sections/Hero:section', box: [0, 100, 1280, 2000] }),
    node({ ks: 'sections/Hero:section/div', box: [40, 140, 600, 300] }),
    node({ ks: 'sections/Side:aside', box: [1040, 0, 240, 400] }),
    node({ ks: 'sections/hero/Badge:span', box: [0, 0, 80, 80] }),
    node({ ks: 'sections/Rule:hr', box: [0, 90, 1280, 23] }),
    node({ ks: 'sections/Drawer:div', box: [-400, 0, 400, 800], hidden: true }),
  ];
  assert.deepEqual(sectionPictures(nodes, 'cards'), [
    {
      file: join('cards', 'Hero.webp'),
      clip: { x: 0, y: 100, width: 1280, height: 640, scale: 0.35 },
    },
    {
      file: join('cards', 'Side.webp'),
      clip: { x: 1040, y: 0, width: 240, height: 400, scale: 1 },
    },
  ]);
});

test('a visit with cards writes a picture of each section beside the card', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined || reader === undefined) return t.skip(NO_BROWSER);
  const file = join(dir, 'sections.html');
  writeFileSync(
    file,
    `<!doctype html><html><body style="margin:0"><div id="root">
<section data-ks="sections/Hero:section" style="height:400px;background:#f00"></section>
<section data-ks="sections/Pricing:section" style="height:2000px;background:#0f0"></section>
<section data-ks="sections/Rule:section" style="height:10px;background:#00f"></section>
</div></body></html>`,
  );
  const shots = join(dir, 'sections', 'build', 'shots');
  const cards = join(shots, SECTION_PICTURE.folder);
  await visitCard(file, join(shots, CARD_PICTURE.file), cards);
  assert.deepEqual(await sizeOf(join(shots, CARD_PICTURE.file)), { width: 640, height: 525 });
  assert.deepEqual(await sizeOf(join(cards, 'Hero.webp')), { width: 448, height: 140 });
  assert.deepEqual(await sizeOf(join(cards, 'Pricing.webp')), { width: 448, height: 224 });
  assert.equal(existsSync(join(cards, 'Rule.webp')), false);
});

test('a visit with card null writes no picture', { timeout: TEST_MS }, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  mkdirSync(join(dir, 'none'), { recursive: true });
  const card = join(dir, 'none', CARD_PICTURE.file);
  await visitCard(pageFile('none.html', 400), null);
  assert.equal(existsSync(card), false);
});
