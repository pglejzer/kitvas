// A draft is not trusted: the page a check's browser opens reaches no network, unless the session
// was opened for the web. Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { createPlaywrightHost } from '../../../../src/checks/adapters/browser/playwright-host.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER, type Site, serveSite } from '../site.ts';

const TEST_MS = 120_000;
const options = { roots: [PLUGIN_ROOT], browsersDir: join(tempDir(), 'browsers') };

/**
 * A built page that asks `origin` for a picture and by `fetch`, and leaves the mark `settled` once
 * both have ended. A frame waits for that too, so the look reads the page only after it.
 */
function askingPage(origin: string): string {
  const file = join(tempDir('kitvas-reach-'), 'index.html');
  const script = [
    'const picture = new Promise((done) => {',
    '  const image = new Image();',
    '  image.onload = image.onerror = done;',
    `  image.src = ${JSON.stringify(`${origin}/private.png`)};`,
    '});',
    `const asked = fetch(${JSON.stringify(`${origin}/index.html`)}, { mode: 'no-cors' })`,
    '  .catch(() => {});',
    'const settled = Promise.all([picture, asked]).then(() => {',
    "  const mark = document.createElement('i');",
    "  mark.dataset.ks = 'settled';",
    '  document.body.append(mark);',
    '});',
    'const frame = window.requestAnimationFrame.bind(window);',
    'window.requestAnimationFrame = (run) => settled.then(() => frame(run));',
    "document.documentElement.dataset.example = 'shown';",
  ].join('\n');
  writeFileSync(
    file,
    `<!doctype html><html><head><meta charset="utf-8"></head><body><script>${script}</script></body></html>`,
  );
  return file;
}

/** What the site was asked for while `session` looked at the page. */
async function asked(session: BrowserSession, site: Site): Promise<[number, number]> {
  assert.ok(session.inspect);
  const report = await session.inspect({
    page: askingPage(site.origin),
    search: '',
    width: 800,
    height: 600,
    vars: [],
    fonts: [],
  });
  assert.deepEqual(report.marks, ['settled']);
  // What lies on the web is not the page's to get, so it is no failed request of the page.
  assert.deepEqual(report.failed, []);
  return [site.hits('/private.png'), site.hits('/index.html')];
}

/** A session, or undefined when no browser starts here. */
async function session(open: () => Promise<BrowserSession>): Promise<BrowserSession | undefined> {
  try {
    return await open();
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') return undefined;
    throw error;
  }
}

for (const [reach, hits] of [
  [undefined, [0, 0]],
  ['web', [1, 1]],
] as const) {
  const title =
    reach === 'web'
      ? 'a session opened for the web asks the addresses a page names'
      : "a page of a check's browser asks no address it names";
  test(title, { timeout: TEST_MS }, async (t) => {
    const browser = await session(() => createPlaywrightBrowser(options).open(reach));
    if (browser === undefined) return t.skip(NO_BROWSER);
    const site = await serveSite();
    try {
      assert.deepEqual(await asked(browser, site), hits);
    } finally {
      await browser.close();
      await site.close();
    }
  });
}

test("a page in the studio's shared browser asks no address it names", {
  timeout: TEST_MS,
}, async (t) => {
  const host = createPlaywrightHost(options);
  const shared = await host.serve().catch((error: unknown) => {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') return undefined;
    throw error;
  });
  if (shared === undefined) return t.skip(NO_BROWSER);
  const site = await serveSite();
  try {
    const browser = await createPlaywrightBrowser({
      ...options,
      shared: { name: shared.name, endpoint: shared.endpoint },
    }).open();
    try {
      assert.deepEqual(await asked(browser, site), [0, 0]);
    } finally {
      await browser.close();
    }
  } finally {
    await site.close();
    await shared.close();
  }
});
