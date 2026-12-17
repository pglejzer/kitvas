// The check's full-page shot of a page taller than Chromium draws in one capture: shot in slices and
// joined into the one file, so the bottom is the page's bottom, not its top again. A page under the
// limit is the plain full-page shot, byte for byte. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { decodePng, pngSize, type Rgba } from '../png.ts';
import { NO_BROWSER, openSession } from '../site.ts';

const TEST_MS = 240_000;
const WIDTH = 390;
const RED: Rgba = [255, 0, 0, 255];
const GREEN: Rgba = [0, 255, 0, 255];
const BLUE: Rgba = [0, 0, 255, 255];
const BAR: Rgba = [255, 255, 0, 255];

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;

let session: BrowserSession | undefined;
let reader: PlaywrightBrowser | undefined;
const dir = tempDir('kitvas-tall-shot-');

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

/** A page 390 wide: a red top, a green middle and a blue end of `height` px in all, and a fixed bar. */
function pageFile(name: string, height: number): string {
  const file = join(dir, name, 'build', 'html', 'index.html');
  mkdirSync(join(dir, name, 'build', 'html'), { recursive: true });
  writeFileSync(
    file,
    `<!doctype html><html><body style="margin:0"><div id="root">
<div style="height:200px;background:#f00"></div>
<div style="height:${height - 400}px;background:#0f0"></div>
<div style="height:200px;background:#00f"></div>
<div style="position:fixed;top:0;left:0;width:100%;height:30px;background:#ff0"></div>
</div></body></html>`,
  );
  return file;
}

async function visitShot(page: string, shot: string, width = WIDTH): Promise<void> {
  assert.ok(session);
  await session.visit({
    page,
    state: 'filled',
    width,
    height: 800,
    screenshot: shot,
    card: null,
    passes: [],
    options: {},
  });
}

test('a page of 20 000 px is shot whole: its bottom is blue, its middle green, no bar repeated', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const shot = join(dir, 'tall', 'build', 'shots', 'filled-390.png');
  await visitShot(pageFile('tall', 20_000), shot);
  const bytes = readFileSync(shot);
  assert.deepEqual(pngSize(bytes), [WIDTH, 20_000]);
  const image = decodePng(bytes);
  assert.deepEqual(image.pixel(100, 20_000 - 10), BLUE);
  assert.deepEqual(image.pixel(100, 17_000), GREEN);
  assert.deepEqual(image.pixel(100, 100), RED);
  // The fixed bar is where the page's top is, once.
  assert.deepEqual(image.pixel(100, 10), BAR);
});

test('a page over 1800 px is also kept in readable parts that continue each other', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const shot = join(dir, 'parts', 'build', 'shots', 'filled-390.png');
  await visitShot(pageFile('parts', 20_000), shot);
  const part = (n: number): string =>
    join(
      dir,
      'parts',
      'build',
      'shots',
      'parts',
      `filled-390.part${String(n).padStart(2, '0')}.png`,
    );
  for (let n = 1; n <= 11; n += 1) assert.deepEqual(pngSize(readFileSync(part(n))), [WIDTH, 1800]);
  const last = readFileSync(part(12));
  assert.deepEqual(pngSize(last), [WIDTH, 200]);
  assert.equal(existsSync(part(13)), false);
  assert.deepEqual(decodePng(last).pixel(100, 190), BLUE);
  const second = decodePng(readFileSync(part(2)));
  assert.deepEqual(second.pixel(100, 0), GREEN);
  assert.deepEqual(second.pixel(100, 0), decodePng(readFileSync(shot)).pixel(100, 1800));
  // The fixed bar is on the first part only.
  assert.notDeepEqual(second.pixel(100, 10), BAR);
});

test('a page of 1800 px or less writes no parts', { timeout: TEST_MS }, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  await visitShot(pageFile('whole', 1500), join(dir, 'whole', 'build', 'shots', 'filled-390.png'));
  assert.equal(existsSync(join(dir, 'whole', 'build', 'shots', 'parts')), false);
});

test('the parts of an option shot are named after the whole file', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const shots = join(dir, 'option', 'build', 'shots');
  await visitShot(pageFile('option', 4000), join(shots, 'filled-390.theme-dark.png'));
  assert.deepEqual(
    pngSize(readFileSync(join(shots, 'parts', 'filled-390.theme-dark.part01.png'))),
    [WIDTH, 1800],
  );
  assert.equal(existsSync(join(shots, 'parts', 'filled-390.theme-dark.part03.png')), true);
});

test('no transition runs while the page is narrowed for the shot', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  // The narrow moment of a taller-than-window shot jumps the block out at once, and the way back
  // would hold it out for 10 s: a shot without STILL shows the ground where the block stands.
  const file = join(dir, 'slide', 'build', 'html', 'index.html');
  mkdirSync(join(dir, 'slide', 'build', 'html'), { recursive: true });
  writeFileSync(
    file,
    `<!doctype html><html><head><style>
#block { position: absolute; left: 0; top: 100px; width: 200px; height: 200px; background: #f00;
  transition: transform 10s step-end; }
@media (max-width: 1000px) { #block { transform: translateX(-200px); transition: transform 10s step-start; } }
</style></head><body style="margin:0"><div style="height:1500px"></div><div id="block"></div></body></html>`,
  );
  const shot = join(dir, 'slide', 'build', 'shots', 'filled-1280.png');
  await visitShot(file, shot, 1280);
  assert.deepEqual(decodePng(readFileSync(shot)).pixel(100, 200), RED);
});

test('a page under the limit is the plain full-page shot, byte for byte', {
  timeout: TEST_MS,
}, async (t) => {
  if (session === undefined || reader === undefined) return t.skip(NO_BROWSER);
  const page = pageFile('short', 1500);
  const shot = join(dir, 'short', 'build', 'shots', 'filled-390.png');
  await visitShot(page, shot);
  const context = await reader.newContext({
    viewport: { width: WIDTH, height: 800 },
    deviceScaleFactor: 1,
  });
  try {
    const plain = await context.newPage();
    await plain.goto(pathToFileURL(page).href);
    const expected = await plain.screenshot({ fullPage: true });
    assert.ok(Buffer.from(expected).equals(readFileSync(shot)));
  } finally {
    await context.close();
  }
});
