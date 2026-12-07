// The styles a carried class adds to the page's head as it runs, through the framework's document,
// in a real page: they stand before the page's static sheets, so where a static sheet holds the
// same rules its order wins, as it does on the original page, which has only static sheets; a
// style no static sheet has a rule for still applies. The static sheet here is a style in the
// page's head before anything is drawn. Each class's view reads a member of it, so its copy makes
// the class. Needs Chrome, Edge or Chromium; skips when none starts. The packages, the classes and
// their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../helpers/parity.ts';

const browser = createPlaywrightBrowser({
  roots: [PLUGIN_ROOT],
  browsersDir: join(tempDir(), 'browsers'),
});

let session: BrowserSession | undefined;
after(async () => {
  await session?.close();
  await stopDrawing();
});

/** The browser, once; undefined (the test skipped) when this machine has none. */
async function opened(t: TestContext): Promise<BrowserSession | undefined> {
  try {
    session ??= await browser.open();
    return session;
  } catch (error) {
    if (error instanceof KitvasError && error.code === 'BROWSER_MISSING') {
      t.skip(NO_BROWSER);
      return undefined;
    }
    throw error;
  }
}

/** A class whose constructor adds `rules` to the head by `put` (a call on `head` and `style`). */
const styled = (
  name: string,
  tag: string,
  view: string,
  rules: string,
  put: string,
  members: string[] = [],
) =>
  declaration(`class ${name}`, 'Component', drawn(tag, view), [
    '_doc = inject(DOCUMENT);',
    'constructor() {',
    '  const style = this._doc.createElement("style");',
    `  style.textContent = '${rules}';`,
    `  this._doc.head.${put};`,
    '}',
    ...members,
  ]);

/** What the browser computed for the `.wd-a` element, kept in signals the view binds, once drawn. */
const MARKS = [
  "_display = signal('');",
  "_margin = signal('');",
  'ngAfterViewInit() {',
  '  setTimeout(() => {',
  "    const computed = getComputedStyle(document.querySelector('.wd-a'));",
  '    this._display.set(computed.display);',
  '    this._margin.set(computed.marginLeft);',
  '  });',
  '}',
];

/** A member a view reads, so its copy makes the class. */
const AT = ['_at() {', '  const at = 1;', '  return at;', '}'];

/** The element the signals mark, with the classes it holds. */
const mark = (classes: string): string =>
  `<i class="${classes}" [attr.data-display]="_display()" [attr.data-margin]="_margin()"></i>`;

async function drawnOf(
  page: BrowserSession,
  sheet: string,
  lines: string[],
  exported: string[],
): Promise<string> {
  const head = ["import * as i0 from '@tiny/core';", ...lines];
  const compiled = describeIr(irOfPackage(packageOf('wd-live', head, exported)), noValues);
  const [first] = componentOf(compiled, 'TinyGallery').examples;
  assert.ok(first, 'TinyGallery has an example');
  return drawLive(page, compiled, 'TinyGallery', { ...first, code: '<TinyGallery />' }, sheet);
}

const IMPORTS = "import { DOCUMENT, inject, signal } from '@tiny/core';";

test("styles two classes add to the head as they run follow the static sheet's order where it holds the same rules", async (t) => {
  // Failed while the head took them after the static sheet: the added rules' own order won, not the
  // static sheet's. Both classes add them in the order the static sheet does not, so whichever runs
  // first, an added style standing after the static sheet makes the element flex.
  const page = await opened(t);
  if (page === undefined) return;
  const gallery = await drawnOf(
    page,
    '.wd-a{display:flex}.wd-b{display:block}',
    [
      IMPORTS,
      styled(
        'TinyGallery',
        'wd-gallery',
        `${mark('wd-a wd-b')}<wd-carousel></wd-carousel>`,
        '.wd-b{display:block}.wd-a{display:flex}',
        'appendChild(style)',
        MARKS,
      ),
      styled(
        'TinyCarousel',
        'wd-carousel',
        '<u [attr.data-at]="_at()"></u>',
        '.wd-b{display:block}.wd-a{display:flex}',
        'appendChild(style)',
        AT,
      ),
    ],
    ['TinyGallery', 'TinyCarousel'],
  );
  assert.match(gallery, /<i class="wd-a wd-b"[^>]* data-display="block"/, gallery);
});

test('a style added with insert-first still stands before the static sheet, and a style the static sheet has no rule for applies', async (t) => {
  // Failed while the head took an appended style after the static sheet: the carousel's rule won.
  const page = await opened(t);
  if (page === undefined) return;
  const gallery = await drawnOf(
    page,
    '.wd-b{display:block}.wd-a{display:flex}',
    [
      IMPORTS,
      styled(
        'TinyGallery',
        'wd-gallery',
        `${mark('wd-a wd-b wd-c')}<wd-carousel></wd-carousel>`,
        '.wd-a{display:flex}.wd-c{margin-left:7px}',
        'insertBefore(style, this._doc.head.firstChild)',
        MARKS,
      ),
      styled(
        'TinyCarousel',
        'wd-carousel',
        '<u [attr.data-at]="_at()"></u>',
        '.wd-b{display:block}',
        'appendChild(style)',
        AT,
      ),
    ],
    ['TinyGallery', 'TinyCarousel'],
  );
  assert.match(
    gallery,
    /<i class="wd-a wd-b wd-c"[^>]* data-display="flex"[^>]* data-margin="7px"/,
    gallery,
  );
});
