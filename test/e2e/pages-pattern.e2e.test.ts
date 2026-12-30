// The `pages.ts` of skills/compose/pages.md in a real browser, bundled as the rules file has it: a
// press on a link opens its page, whatever the link, the drawer or the element around it does with
// the click. Small components stand for the habits of kits. Skips without a browser.

import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, type TestContext, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { createEsbuildBundler } from '../../src/render/adapters/esbuild-bundler.ts';
import { PLUGIN_ROOT } from '../../src/shared/index.ts';
import { NO_BROWSER } from '../checks/adapters/site.ts';
import { JSX_RUNTIME } from '../helpers/draft/render.ts';
import { tempDir } from '../helpers/tmp.ts';
import { launchBrowser } from './helpers/browser.ts';

const TEST_MS = 60_000;

type Page = import('playwright-core').Page;

const ENTRY = `
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { pageHref, pageOf, usePages } from './pages.ts';

const OPTIONS = { page: 'home' };

customElements.define('shadow-link', class extends HTMLElement {
  connectedCallback() {
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = '<a href="' + this.getAttribute('to') + '">Contact</a>';
  }
});

function Drawer() {
  const [isOpen, setOpen] = useState(false);
  const close = (event) => {
    if (!event.defaultPrevented) setOpen(false);
  };
  return (
    <>
      <button id="menu" type="button" onClick={() => setOpen(true)}>Menu</button>
      {isOpen ? (
        <nav id="drawer"><a href={pageHref('prices')} onClick={close}>Prices</a></nav>
      ) : null}
    </>
  );
}

function Screen() {
  const [shared, setAll] = useState({ page: 'start', plan: 'none' });
  const setShared = (change) => setAll((now) => ({ ...now, ...change }));
  usePages(OPTIONS, shared, setShared);
  const open = pageOf(shared, OPTIONS);
  return (
    <>
      <section>
        <a id="plain" href={pageHref('prices')}>Prices</a>
        <a id="quiet" href={pageHref('contact')} onClick={(event) => event.stopPropagation()}>Contact</a>
        <shadow-link to={pageHref('contact')} />
        <Drawer />
        <output>{shared.plan}</output>
      </section>
      <section id="home" hidden={open !== 'home'}>
        <h1 tabIndex={-1}>Home</h1>
        {open === 'home' ? (
          <a id="pick" href={pageHref('prices')} onClick={() => setShared({ plan: 'team' })}>Team</a>
        ) : null}
      </section>
      <section id="prices" hidden={open !== 'prices'}>
        <h1 tabIndex={-1}>Prices</h1>
        <a id="jump" href="#terms">Terms</a>
        <p id="terms">Terms</p>
      </section>
      <section id="contact" hidden={open !== 'contact'}><h1 tabIndex={-1}>Contact</h1></section>
    </>
  );
}

// Drawn at once, so the page listens before the first press.
flushSync(() => createRoot(document.getElementById('root')).render(<Screen />));
`;

let browser: import('playwright-core').Browser | undefined;
let page: Page | undefined;
let address = '';

before(
  async () => {
    browser = await launchBrowser();
    if (browser === undefined) return;
    const rules = readFileSync(join(PLUGIN_ROOT, 'skills', 'compose', 'pages.md'), 'utf8');
    const pattern = /```ts\r?\n(.*?)```/s.exec(rules)?.[1];
    assert.ok(pattern !== undefined, 'pages.md holds no ts block');
    const dir = tempDir();
    writeFileSync(join(dir, 'pages.ts'), pattern);
    const bundler = createEsbuildBundler({ roots: [PLUGIN_ROOT], jsxRuntime: JSX_RUNTIME });
    try {
      const built = await bundler.bundle({
        workingDir: dir,
        entry: { name: 'entry.tsx', source: ENTRY },
        alias: {},
      });
      assert.deepEqual(built.errors, []);
      writeFileSync(join(dir, 'index.js'), built.js);
    } finally {
      await bundler.dispose();
    }
    // A page of its own address: on a blank one the browser keeps no history to go back in.
    writeFileSync(
      join(dir, 'index.html'),
      '<!doctype html><meta charset="utf-8"><div id="root"></div><script src="index.js"></script>',
    );
    address = pathToFileURL(join(dir, 'index.html')).href;
    page = await browser.newPage();
  },
  { timeout: TEST_MS },
);

after(async () => {
  await browser?.close();
});

/** The draft at its first page, or a skipped test. */
async function start(t: TestContext): Promise<Page | undefined> {
  if (page === undefined) t.skip(NO_BROWSER);
  await page?.goto(address);
  return page;
}

/** Waits until this page of the draft is open and its heading has the focus. */
const opened = (on: Page, id: string): Promise<unknown> =>
  on.waitForSelector(`#${id} h1:focus`, { timeout: 5_000 });

const addressOf = (on: Page): Promise<string> => on.evaluate(() => location.href);

test('a link that stops the press opens its page', { timeout: TEST_MS }, async (t) => {
  const on = await start(t);
  if (on === undefined) return;
  await on.click('#quiet');
  await opened(on, 'contact');
});

test('a drawer that closes only on a press nobody prevented closes, and the page opens', {
  timeout: TEST_MS,
}, async (t) => {
  const on = await start(t);
  if (on === undefined) return;
  await on.click('#menu');
  await on.click('#drawer a');
  await opened(on, 'prices');
  assert.equal(await on.isVisible('#drawer'), false);
});

test('a link inside an open shadow root opens its page', { timeout: TEST_MS }, async (t) => {
  const on = await start(t);
  if (on === undefined) return;
  await on.click('shadow-link a');
  await opened(on, 'contact');
});

test('a link drawn only on its own page still sets its value before it goes', {
  timeout: TEST_MS,
}, async (t) => {
  const on = await start(t);
  if (on === undefined) return;
  await on.click('#pick');
  await opened(on, 'prices');
  assert.equal(await on.textContent('output'), 'team');
});

test('Back returns to the page before, and the address of the document never changes', {
  timeout: TEST_MS,
}, async (t) => {
  const on = await start(t);
  if (on === undefined) return;
  const first = await addressOf(on);
  await on.click('#plain');
  await opened(on, 'prices');
  assert.equal(await addressOf(on), first);
  await on.evaluate(() => history.back());
  await on.waitForSelector('#home h1', { timeout: 5_000 });
  assert.equal(await addressOf(on), first);
});

test('a link to a place on the open page leaves that page open, also by Back', {
  timeout: TEST_MS,
}, async (t) => {
  const on = await start(t);
  if (on === undefined) return;
  await on.click('#plain');
  await opened(on, 'prices');
  await on.click('#jump');
  await on.waitForFunction(() => location.hash === '#terms');
  assert.equal(await on.isVisible('#prices h1'), true);
  await on.evaluate(() => history.back());
  await on.waitForFunction(() => location.hash === '');
  assert.equal(await on.isVisible('#prices h1'), true);
});

test('Enter on a focused link opens its page', { timeout: TEST_MS }, async (t) => {
  const on = await start(t);
  if (on === undefined) return;
  await on.focus('#plain');
  await on.keyboard.press('Enter');
  await opened(on, 'prices');
});
