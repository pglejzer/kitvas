// The `graphics` pass in a real browser: which graphics stand out from what is behind them. The page
// is test/fixtures/checks/graphics.html (read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { graphicsPass } from '../../../../src/checks/adapters/facts/playwright-graphics.ts';
import { NO_BROWSER } from '../site.ts';
import { closeBrowser, openBrowser, withFixture } from './fixture-page.ts';

const TEST_MS = 120_000;

before(openBrowser);
after(closeBrowser);

test('the graphics pass tells a graphic that vanishes from one that reads, and leaves the page as it was', {
  timeout: TEST_MS,
}, async (t) => {
  const read = await withFixture('graphics.html', async (page) => {
    const html = (): Promise<string> => page.evaluate(() => document.documentElement.outerHTML);
    const before = await html();
    const graphics = await graphicsPass(page);
    const shares = new Map<string, number>();
    for (const { node, share } of graphics) {
      const id = await page.evaluate((at) => {
        const listed = (window as unknown as { __KITVAS_NODES__?: Element[] }).__KITVAS_NODES__;
        return listed?.[at]?.id ?? '';
      }, node);
      shares.set(id, share);
    }
    return { shares, same: before === (await html()) };
  });
  if (read === undefined) return t.skip(NO_BROWSER);
  const share = (id: string): number => read.shares.get(id) ?? Number.NaN;
  const listed = [...read.shares.keys()].join(', ');
  assert.ok(share('white-on-light') > 0.5, `a white wordmark on white: ${listed}`);
  assert.ok(share('masked') > 0.5, `a pale masked icon on white: ${listed}`);
  assert.ok(share('white-on-dark') <= 0.5, `a white wordmark on dark: ${listed}`);
  assert.ok(share('icon') <= 0.5, `a dark icon on white: ${listed}`);
  assert.ok(!read.shares.has('photo'), 'a raster image is never a candidate');
  assert.ok(!read.shares.has('picture'), `a vector picture that fills its box: ${listed}`);
  assert.ok(!read.shares.has('picture-coloured'), `the same with a background colour: ${listed}`);
  assert.ok(read.same, 'no mark attribute or style is left on the page');
});
