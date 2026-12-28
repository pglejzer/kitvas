// `inspectPage` asked for a warm look: the build's page is loaded once and kept, loaded again only
// for a build of another name, each example is drawn in it through the page's `__KITVAS_DRAW__`,
// and each report holds only what its own draw did. The page here is an invented one that keeps to
// that contract itself. Skips without a browser.

import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import type { KeptPages } from '../../../../src/checks/adapters/browser/kept-pages.ts';
import { keepPages } from '../../../../src/checks/adapters/browser/kept-pages.ts';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { inspectPage } from '../../../../src/checks/adapters/browser/playwright-inspect.ts';
import type { Inspect, InspectReport } from '../../../../src/checks/ports/browser.ts';
import { loadDep, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { NO_BROWSER } from '../site.ts';

const TEST_MS = 120_000;

type Playwright = typeof import('playwright-core');
type PlaywrightBrowser = import('playwright-core').Browser;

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

/**
 * A catalog page of an invented kit that draws in place: `Card.1` draws a div, notes a context read
 * and logs an error; `Card.2` draws a section; `Boom.1` throws; `Loop.1` logs an error and never
 * ends; any other key fails. `Find.1` and
 * `Note.1` draw a text field that shows what is typed into it, `Fold.1` a closed button and
 * `Fold.2` an open one, with closed ones that are no button of the root. The page keeps the effects
 * of its one component, and fires them when asked.
 */
const DRAWING_PAGE = `<!doctype html>
<html><body><div id="root"></div><script>
window.__READS__ = [];
window.__KITVAS_CONTEXTS__ = () => ({
  missing: window.__READS__, misses: {}, provides: {}, through: {}, rendered: {}, hosts: {}, silent: [], blank: [], roles: {},
});
window.__NOTES__ = ['listens:resize'];
window.__KITVAS_EFFECTS__ = () => ({ Card: window.__NOTES__ });
window.__KITVAS_FIRE__ = () => { window.__NOTES__ = [...window.__NOTES__, 'fired:resize']; };
const echo = ' oninput="this.nextElementSibling.textContent = this.value"';
const pages = {
  'Find.1': '<input type="checkbox"><input type="search"' + echo + '><p></p>',
  'Note.1': '<textarea' + echo + '></textarea><p></p>',
  'Fold.1': '<button aria-expanded="false">Open</button>',
  'Fold.2': '<button aria-expanded="true">Close</button><div aria-expanded="false">Row</div>',
};
document.body.insertAdjacentHTML('beforeend', '<button aria-expanded="false">Outside</button>');
window.__KITVAS_DRAW__ = (key) => {
  const html = document.documentElement;
  const root = document.getElementById('root');
  delete html.dataset.example;
  window.__READS__ = [];
  let mark = 'shown';
  if (key === 'Card.1') {
    root.innerHTML = '<div data-ks="Card.1:Card">One</div>';
    window.__READS__ = [0];
    console.error('Card.1 has no title');
  } else if (key === 'Card.2') {
    root.innerHTML = '<section data-ks="Card.2:Card">Two</section>';
  } else if (key === 'Boom.1') {
    throw new Error('The draw broke');
  } else if (key === 'Loop.1') {
    console.error('Loop.1 begins', { at: 0 });
    for (;;);
  } else if (key in pages) {
    root.innerHTML = pages[key];
  } else {
    root.innerHTML = '';
    mark = 'failed';
  }
  html.dataset.example = mark;
  return mark;
};
</script></body></html>`;

/** A build folder holding `html`, as its `html/index.html`; gives the page's path. */
function buildPage(html: string): string {
  const dir = join(tempDir('kitvas-inspect-warm-'), 'html');
  mkdirSync(dir, { recursive: true });
  const page = join(dir, 'index.html');
  writeFileSync(page, html);
  return page;
}

/**
 * Kept pages that record what `keep` said of each result, and count the documents the pages they
 * open load: the count sits on the context, so cleaning a kept page does not take it off.
 */
function recording(): { kept: KeptPages; verdicts: boolean[]; loads: () => number } {
  const inner = keepPages();
  const verdicts: boolean[] = [];
  let loads = 0;
  const kept: KeptPages = {
    use: (key, open, work, keep) =>
      inner.use(
        key,
        async () => {
          const page = await open();
          page.context().on('request', (request) => {
            if (request.isNavigationRequest()) loads += 1;
          });
          return page;
        },
        work,
        (result) => {
          const verdict = keep(result);
          verdicts.push(verdict);
          return verdict;
        },
      ),
  };
  return { kept, verdicts, loads: () => loads };
}

/** A warm look at `key` on the page of the build named `build` (`'1'` unless given), acted on. */
const warmLook = (
  kept: KeptPages,
  page: string,
  key: string,
  build = '1',
  act: Inspect['act'] = {},
): Promise<InspectReport> => {
  const look = {
    page,
    search: `?example=${key}`,
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
    warm: build,
    act,
  };
  return inspectPage(browser as PlaywrightBrowser, kept, look, '');
};

test('two examples drawn warm load the page once, and each report holds only its own draw', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const page = buildPage(DRAWING_PAGE);
  const { kept, verdicts, loads } = recording();
  const one = await warmLook(kept, page, 'Card.1');
  const two = await warmLook(kept, page, 'Card.2');
  assert.equal(loads(), 1);
  assert.equal(one.example, 'shown');
  assert.deepEqual(one.tags, { 'Card.1:Card': 'div' });
  assert.deepEqual(one.contexts.missing, [0]);
  assert.ok(
    one.errors.some((error) => error.includes('Card.1 has no title')),
    String(one.errors),
  );
  assert.equal(two.example, 'shown');
  assert.deepEqual(two.tags, { 'Card.2:Card': 'section' });
  assert.deepEqual(two.marks, ['Card.2:Card']);
  assert.deepEqual(two.contexts.missing, []);
  // The error the first draw logged stays in the first report.
  assert.deepEqual(two.errors, []);
  assert.deepEqual(verdicts, [true, true]);
});

test('a kept warm page loads again when the build it shows is named otherwise', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  // One file on disk for both builds: only the name says the second one was built again.
  const page = buildPage(DRAWING_PAGE);
  const { kept, loads } = recording();
  await warmLook(kept, page, 'Card.1', '1');
  assert.equal(loads(), 1);
  await warmLook(kept, page, 'Card.2', '1');
  assert.equal(loads(), 1);
  const again = await warmLook(kept, page, 'Card.1', '2');
  assert.equal(loads(), 2);
  assert.equal(again.example, 'shown');
  assert.deepEqual(again.tags, { 'Card.1:Card': 'div' });
});

test('a text to type goes into the first text field of the root before the page is read', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const page = buildPage(DRAWING_PAGE);
  const { kept } = recording();
  // A checkbox stands before the field.
  const find = await warmLook(kept, page, 'Find.1', '1', { type: 'Pear' });
  assert.ok(find.text.includes('Pear'), find.text);
  const note = await warmLook(kept, page, 'Note.1', '1', { type: 'Plum' });
  assert.ok(note.text.includes('Plum'), note.text);
  // Nothing is typed where the look does not ask.
  const plain = await warmLook(kept, page, 'Find.1');
  assert.equal(plain.text, 'Outside');
});

test('the effects the page notes are read after it fired them, and it fires only when asked', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const page = buildPage(DRAWING_PAGE);
  const { kept } = recording();
  const rest = await warmLook(kept, page, 'Card.2');
  assert.deepEqual(rest.effects, { Card: ['listens:resize'] });
  const fired = await warmLook(kept, page, 'Card.2', '1', { fire: true });
  assert.deepEqual(fired.effects, { Card: ['listens:resize', 'fired:resize'] });
});

test('a page expands when its root holds a closed button, and not for an open one or one elsewhere', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const page = buildPage(DRAWING_PAGE);
  const { kept } = recording();
  assert.equal((await warmLook(kept, page, 'Fold.1')).expands, true);
  assert.equal((await warmLook(kept, page, 'Fold.2')).expands, false);
});

test('an example whose warm draw fails is failed, and its page is kept', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const { kept, verdicts } = recording();
  const gone = await warmLook(kept, buildPage(DRAWING_PAGE), 'Gone.1');
  assert.equal(gone.example, 'failed');
  assert.deepEqual(verdicts, [true]);
});

test('a page that cannot draw in place, or whose draw throws, has no mark and is not kept', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  // A mark the page wrote at load is no answer to a warm look.
  const plain = buildPage(
    '<!doctype html><html data-example="shown"><body><div id="root"><div data-ks="Card.1:Card">x</div></div></body></html>',
  );
  const { kept, verdicts } = recording();
  const none = await warmLook(kept, plain, 'Card.1');
  assert.equal(none.example, null);
  assert.ok(none.errors.length > 0);
  const broke = await warmLook(kept, buildPage(DRAWING_PAGE), 'Boom.1');
  assert.equal(broke.example, null);
  assert.ok(
    broke.errors.some((error) => error.includes('The draw broke')),
    String(broke.errors),
  );
  assert.deepEqual(verdicts, [false, false]);
});

test('an example whose draw never ends has no mark, and the next one is drawn on a page of its own', {
  timeout: 40_000,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const page = buildPage(DRAWING_PAGE);
  const { kept, verdicts, loads } = recording();
  const endless = await warmLook(kept, page, 'Loop.1');
  assert.equal(endless.example, null);
  assert.ok(endless.errors.length > 0);
  const next = await warmLook(kept, page, 'Card.2');
  assert.equal(next.example, 'shown');
  assert.equal(loads(), 2);
  assert.deepEqual(verdicts, [false, true]);
});
