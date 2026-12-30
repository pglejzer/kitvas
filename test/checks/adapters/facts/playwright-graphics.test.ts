// The `graphics` pass in a real browser: which graphics stand out from what is behind them. The page
// is test/fixtures/checks/graphics.html (read its README). Skips when this machine has no browser.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { graphicsPass } from '../../../../src/checks/adapters/facts/playwright-graphics.ts';
import { NO_BROWSER } from '../site.ts';
import { closeBrowser, openBrowser, type Page, withFixture } from './fixture-page.ts';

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
  assert.ok(!read.shares.has('switched-off'), `an icon of a disabled button: ${listed}`);
  assert.ok(!read.shares.has('backdrop'), `hidden, with text on it: ${listed}`);
  assert.ok(share('named-under-text') > 0.5, `text on it, not hidden: ${listed}`);
  assert.ok(share('beside') > 0.5, `hidden, with no seen text on it: ${listed}`);
  assert.ok(read.same, 'no mark attribute or style is left on the page');
});

type Read = { share: number; covered: number };

/** The pass on the page as it stands: each graphic's read by its id. */
async function readByIds(page: Page): Promise<Map<string, Read>> {
  const reads = new Map<string, Read>();
  for (const { node, share, covered } of await graphicsPass(page)) {
    const id = await page.evaluate((at) => {
      const listed = (window as unknown as { __KITVAS_NODES__?: Element[] }).__KITVAS_NODES__;
      return listed?.[at]?.id ?? '';
    }, node);
    reads.set(id, { share, covered });
  }
  return reads;
}

const display = (page: Page, id: string, value: string): Promise<void> =>
  page.evaluate(
    ({ at, to }) => {
      const element = document.getElementById(at);
      if (element) element.style.display = to;
    },
    { at: id, to: value },
  );

test('graphics apart, overlapping and far below are each read as they are alone', {
  timeout: TEST_MS,
}, async (t) => {
  const read = await withFixture('graphics-shots.html', async (page) => {
    const together = await readByIds(page);
    const alone = new Map<string, Read>();
    const ids = ['apart-mark', 'apart-icon', 'over-mark', 'over-icon', 'far-mark'];
    for (const id of ids) {
      // The others are taken off the page one at a time; this one stands where it stood.
      for (const other of ids) if (other !== id) await display(page, other, 'none');
      const one = (await readByIds(page)).get(id);
      if (one !== undefined) alone.set(id, one);
      for (const other of ids) await display(page, other, '');
    }
    return { together, alone };
  });
  if (read === undefined) return t.skip(NO_BROWSER);
  for (const id of ['apart-mark', 'apart-icon', 'over-icon', 'far-mark']) {
    assert.deepEqual(read.together.get(id), read.alone.get(id), `${id} together and alone`);
  }
  // The icon covers a few pixels of the mark under it; in one shot its lines would count as the mark's.
  assert.equal(read.together.get('over-mark')?.share, read.alone.get('over-mark')?.share);
  assert.ok(
    (read.together.get('far-mark')?.share ?? 0) > 0.5,
    'a graphic far below the window is read',
  );
  assert.ok((read.together.get('apart-icon')?.share ?? 1) <= 0.5, 'the dark icon reads');
});

test('the pass gives the page no resize and no media query change, and leaves it at its top', {
  timeout: TEST_MS,
}, async (t) => {
  const read = await withFixture('graphics-shots.html', async (page) => {
    await page.evaluate(() => {
      (window as unknown as { seen: string[] }).seen = [];
    });
    await graphicsPass(page);
    return page.evaluate(() => ({
      seen: (window as unknown as { seen: string[] }).seen,
      top: window.scrollY,
    }));
  });
  if (read === undefined) return t.skip(NO_BROWSER);
  assert.deepEqual(read.seen, []);
  assert.equal(read.top, 0);
});
