// `keepPages` in a real browser: a page is used again under the same key and comes back as new, and
// a context that failed, or whose result is not kept, is closed. Skips without a browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { keepPages } from '../../../../src/checks/adapters/browser/kept-pages.ts';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { loadDep, PAGE_ORIGIN, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../site.ts';

const TEST_MS = 120_000;

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;
type Page = import('playwright-core').Page;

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

/** A page at the page origin, whose `/slow` answers after 300 ms. */
async function open(): Promise<Page> {
  const context = await (browser as PlaywrightBrowser).newContext();
  await context.route(`${PAGE_ORIGIN}/**`, async (route) => {
    if (route.request().url().endsWith('/slow')) await new Promise((done) => setTimeout(done, 300));
    await route
      .fulfill({ contentType: 'text/html', body: '<!doctype html><title>kept</title>' })
      .catch(() => undefined);
  });
  const page = await context.newPage();
  await page.goto(`${PAGE_ORIGIN}/`);
  return page;
}

const always = (): boolean => true;
const opened = (page: Page): Promise<Page> => Promise.resolve(page);

test('the same key gets the same page, another key a new one', { timeout: TEST_MS }, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const kept = keepPages();
  const first = await kept.use('a', open, async (page) => page, always);
  const again = await kept.use('a', open, async (page) => page, always);
  const other = await kept.use('b', open, async (page) => page, always);
  assert.equal(again, first);
  assert.notEqual(other, first);
  await first.context().close();
  await other.context().close();
});

test('what the first use left is gone in the second', { timeout: TEST_MS }, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const kept = keepPages();
  let heard = 0;
  const first = await kept.use(
    'a',
    open,
    async (page) => {
      page.on('console', () => {
        heard += 1;
      });
      await page.evaluate(() => {
        sessionStorage.setItem('s', '1');
        localStorage.setItem('l', '1');
      });
      await page.context().addCookies([{ name: 'c', value: '1', url: PAGE_ORIGIN }]);
      return page;
    },
    always,
  );
  const left = await kept.use(
    'a',
    open,
    async (page) => {
      await page.evaluate(() => console.log('hello'));
      await page.waitForTimeout(100);
      return page.evaluate(() => [
        sessionStorage.getItem('s'),
        localStorage.getItem('l'),
        document.cookie,
      ]);
    },
    always,
  );
  assert.deepEqual(left, [null, null, '']);
  assert.equal(heard, 0);
  await first.context().close();
});

test('a request of the first use that ends late is not heard by the second', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const kept = keepPages();
  const first = await kept.use(
    'a',
    open,
    async (page) => {
      void page.evaluate(() => fetch('/slow').catch(() => null));
      return page;
    },
    always,
  );
  const heard: string[] = [];
  await kept.use(
    'a',
    open,
    async (page) => {
      page.on('response', () => heard.push('response'));
      page.on('requestfinished', () => heard.push('requestfinished'));
      page.on('requestfailed', () => heard.push('requestfailed'));
      await page.waitForTimeout(600);
    },
    always,
  );
  assert.deepEqual(heard, []);
  await first.context().close();
});

test('a work that throws, or a result not kept, closes the context', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const kept = keepPages();
  const page = await open();
  await assert.rejects(
    kept.use(
      'a',
      () => opened(page),
      async () => {
        throw new Error('boom');
      },
      always,
    ),
    /boom/,
  );
  assert.equal(browser.contexts().includes(page.context()), false);
  const other = await open();
  await kept.use(
    'b',
    () => opened(other),
    async () => 1,
    () => false,
  );
  assert.equal(browser.contexts().includes(other.context()), false);
});
