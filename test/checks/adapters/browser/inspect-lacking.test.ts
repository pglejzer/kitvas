// `inspectPage` asked for what tells the page's theme (`Inspect.root`) also says what the page lacks:
// the classes of its empty elements no rule names, and the fonts its text asks for and no sheet has.
// The classes and the fonts are invented. Skips without a browser.

import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { keepPages } from '../../../../src/checks/adapters/browser/kept-pages.ts';
import { CANDIDATES } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import { inspectPage } from '../../../../src/checks/adapters/browser/playwright-inspect.ts';
import type { InspectReport } from '../../../../src/checks/ports/browser.ts';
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

/** What a page with `css` and `body` lacks, asked for unless `asked` says otherwise. */
async function lackingOf(
  css: string,
  body: string,
  asked = true,
): Promise<InspectReport['lacking']> {
  const page = join(tempDir('kitvas-inspect-lacking-'), 'example.html');
  writeFileSync(
    page,
    `<!doctype html><html data-example="shown"><head><style>${css}</style></head><body><div id="root">${body}</div></body></html>`,
  );
  const look = {
    page,
    search: '?example=Card.1',
    width: 1280,
    height: 800,
    vars: [],
    fonts: [],
    ...(asked ? { root: true as const } : {}),
  };
  const report = await inspectPage(browser as PlaywrightBrowser, keepPages(), look, '');
  return report.lacking;
}

test('an empty element whose class no rule names lacks it; one that draws something does not', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const css = `
.acme-icon { width: 16px; }
@media all { .acme-ruled\\:on { color: red; } }
i[title="before"]::before { content: "x"; }
i[title="picture"] { background-image: linear-gradient(red, blue); }`;
  const body = `
<i class="acme-icon glyph glyph-check"></i>
<i class="glyph glyph-plus"><!-- a note --></i>
<i class="acme-ruled:on"></i>
<i class="holds-child"><b>x</b></i>
<i class="holds-text">x</i>
<i class="drawn-before" title="before"></i>
<i class="drawn-picture" title="picture"></i>
<svg class="shape"><path class="shape-line" d="M0 0h9"/></svg>
<input class="field">`;
  assert.deepEqual((await lackingOf(css, body)).classes, ['glyph', 'glyph-check', 'glyph-plus']);
  assert.deepEqual(await lackingOf(css, body, false), { classes: [], fonts: [] });
});

test('a font the text asks for first and no sheet of the page has is lacking, with its weights', {
  timeout: TEST_MS,
}, async (t) => {
  if (browser === undefined) return t.skip(NO_BROWSER);
  const css = `
@font-face { font-family: "Acme Own"; src: url("own.woff2"); }
body { font-family: "Acme Unseen", monospace; }
b { font-weight: 500; }
i { font-family: "Acme Own"; }
s { font-family: Arial; }
u { font-family: "Acme Hidden"; display: none; }`;
  const body =
    '<p>Words</p><b>Strong words</b><b>More words</b><i>Own</i><s>Old</s><u>Not shown</u>';
  assert.deepEqual((await lackingOf(css, body)).fonts, [
    { family: 'Acme Unseen', weights: [400, 500] },
    // A machine may have it: what a kit imports is the same on every one.
    { family: 'Arial', weights: [400] },
  ]);
});
