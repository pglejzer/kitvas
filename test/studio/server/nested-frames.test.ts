// Frames inside a draft's page, in a real browser. The studio frames the draft's page; that page
// frames a file of its own build and a page of a third local server. A page of that server also
// frames prototype addresses without the key. Skips when there is no Chrome, Edge or Chromium.

import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { CANDIDATES } from '../../../src/checks/adapters/browser/playwright-browser.ts';
import { loadDep, PLUGIN_ROOT } from '../../../src/shared/index.ts';
import type { Studio } from '../../../src/studio/index.ts';
import { shopDraft } from '../../helpers/draft/drafts.ts';
import { call, openLinkUrl, studioOver, writeFakeBuild } from '../../helpers/studio/studio.ts';

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;
type Frame = import('playwright-core').Frame;
type Page = import('playwright-core').Page;

const TEST_MS = 60_000;
const NO_BROWSER = 'this machine has no Chrome, Edge or Chromium';
/** What a framed page's script does, so a test can tell it ran. */
const MARK = "document.body.dataset.ran = 'yes';";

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

/** A server on a third local port: pages a test gives it, and a count of the paths asked. */
type OtherSite = {
  origin: string;
  serve(path: string, html: string): void;
  hits(path: string): number;
  close(): Promise<void>;
};

function otherSite(): Promise<OtherSite> {
  const pages = new Map<string, string>();
  const asked = new Map<string, number>();
  const server = createServer((request, response) => {
    const path = new URL(request.url ?? '/', 'http://127.0.0.1').pathname;
    asked.set(path, (asked.get(path) ?? 0) + 1);
    const html = pages.get(path);
    response.writeHead(html === undefined ? 404 : 200, {
      'content-type': 'text/html; charset=utf-8',
    });
    response.end(html ?? 'not found');
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      resolve({
        origin: `http://127.0.0.1:${port}`,
        serve: (path, html) => {
          pages.set(path, html);
        },
        hits: (path) => asked.get(path) ?? 0,
        close: () =>
          new Promise((done) => {
            server.closeAllConnections();
            server.close(() => done());
          }),
      });
    });
  });
}

/**
 * A studio over the `shop` draft, whose built page frames `inner.html` of its own build (a page
 * whose script marks it) and `other.html` of `other`; refused requests are kept in `denied`.
 */
async function framingStudio(other: OtherSite) {
  const { store } = shopDraft();
  writeFakeBuild(store);
  const draftPage = [
    '<!doctype html><title>Shop</title><body>',
    '<iframe id="own" src="inner.html"></iframe>',
    `<iframe id="other" src="${other.origin}/other.html"></iframe>`,
    '</body>',
  ];
  store.writeText('shop', 'v1/build/html/index.html', draftPage.join(''));
  store.writeText(
    'shop',
    'v1/build/html/inner.html',
    '<!doctype html><title>Inner</title><body><script src="../js/inner.js"></script></body>',
  );
  store.writeText('shop', 'v1/build/js/inner.js', MARK);
  other.serve('/other.html', `<!doctype html><title>Other</title><body><script>${MARK}</script>`);
  const denied: string[] = [];
  const onDenied = (line: string) => denied.push(line);
  const { studio, errors } = await studioOver(store, {}, { onDenied });
  return { studio, errors, denied };
}

/** The draft's frame on the studio's draft page, once it and every frame inside it loaded. */
async function draftFrame(page: Page, studio: Studio): Promise<Frame> {
  await page.goto(await openLinkUrl(studio, '/drafts/shop'));
  const element = await page.waitForSelector('iframe[src*="/shop/v1/html/index.html"]', {
    state: 'attached',
  });
  const frame = await element.contentFrame();
  assert.ok(frame, 'the studio frames the draft');
  // A document's load waits for the frames inside it, refused ones included.
  await frame.waitForLoadState('load');
  return frame;
}

/** The document in the frame `selector` names inside `parent`. */
async function frameIn(parent: Frame, selector: string): Promise<Frame | null> {
  const element = await parent.waitForSelector(selector, { state: 'attached' });
  return element.contentFrame();
}

/** Whether the frame `selector` names inside `parent` holds a page whose script ran. */
async function ran(parent: Frame, selector: string): Promise<boolean> {
  const child = await frameIn(parent, selector);
  if (child === null) return false;
  try {
    return await child.evaluate(() => document.body.dataset.ran === 'yes');
  } catch {
    // A refused frame holds the browser's error page, which may not take a script.
    return false;
  }
}

/** The refusals of the prototype origin that name the inner file. */
const innerRefusals = (denied: readonly string[]) =>
  denied.filter((line) => line.includes('/inner.html'));

/** A new page whose console lines are kept: they say which policy refused a frame. */
async function loggedPage(chrome: PlaywrightBrowser): Promise<{ page: Page; log: string[] }> {
  const page = await chrome.newPage();
  const log: string[] = [];
  page.on('console', (message) => log.push(message.text()));
  return { page, log };
}

test("a draft page's frame of its own build file loads and runs", {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const other = await otherSite();
  const { studio, errors, denied } = await framingStudio(other);
  const { page, log } = await loggedPage(browser);
  try {
    const draft = await draftFrame(page, studio);
    assert.equal(await ran(draft, '#own'), true, `its own file runs:\n${log.join('\n')}`);
    const own = await frameIn(draft, '#own');
    assert.ok(own);
    // Still sandboxed: an opaque origin that cannot reach the studio's page.
    assert.equal(await own.evaluate(() => origin), 'null');
    const topAccess = await own.evaluate(() => {
      try {
        return String(top?.document.title);
      } catch {
        return 'blocked';
      }
    });
    assert.equal(topAccess, 'blocked');
    // The sandboxed page's request comes as `cross-site`, and the prototype origin served it.
    assert.deepEqual(innerRefusals(denied), []);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
    await studio.close();
    await other.close();
  }
});

test('a frame of another origin stays blank', { timeout: TEST_MS }, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const other = await otherSite();
  const { studio } = await framingStudio(other);
  const { page, log } = await loggedPage(browser);
  try {
    const draft = await draftFrame(page, studio);
    // Its own file runs in the same page, so the blank one is the policy's doing.
    assert.equal(await ran(draft, '#own'), true, `its own file runs:\n${log.join('\n')}`);
    assert.equal(await ran(draft, '#other'), false, 'the page of another origin never runs');
    assert.equal(other.hits('/other.html'), 0, 'the request for another origin never left');
  } finally {
    await page.close();
    await studio.close();
    await other.close();
  }
});

test('a page of another origin gets nothing from a prototype address without the key', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const other = await otherSite();
  const { studio } = await framingStudio(other);
  const page = await browser.newPage();
  try {
    // The address as the browser has it, key included: asked plainly, it is served.
    const file = new URL('inner.html', (await draftFrame(page, studio)).url()).pathname;
    const plain = await call(studio.framePort, { path: file });
    assert.equal(plain.status, 200, 'the address is right');
    // The same address with a wrong key, and with none, framed by a page of another site.
    const key = file.split('/')[2] ?? '';
    const origin = `http://kitvas.localhost:${studio.framePort}`;
    const targets = [
      `${origin}${file.replace(key, 'x'.repeat(key.length))}`,
      `${origin}${file.replace(`/${key}`, '')}`,
    ];
    const statuses = new Map<string, number>();
    page.on('response', (response) => statuses.set(response.url(), response.status()));
    const frames = targets.map((src, index) => `<iframe id="f${index}" src="${src}"></iframe>`);
    other.serve('/frames.html', `<!doctype html><title>Other</title><body>${frames.join('')}`);
    // `goto` waits for the page's load, and the load for its frames.
    await page.goto(`${other.origin}/frames.html`);
    const framing = page.mainFrame();
    assert.equal(await ran(framing, '#f0'), false, 'a wrong key shows nothing');
    assert.equal(await ran(framing, '#f1'), false, 'no key shows nothing');
    assert.deepEqual(
      targets.map((url) => statuses.get(url)),
      [404, 404],
      'both answer 404',
    );
  } finally {
    await page.close();
    await studio.close();
    await other.close();
  }
});
