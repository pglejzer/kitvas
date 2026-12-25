// The directives an element of a copy's view makes by its attributes alone, in a real page: one of
// the package, matched by a bare attribute with no input bound, is made on its element and writes
// on it; so is one of a base package, whose module the kit carries; and the classes and styles its
// host binds read what its inputs and its signals hold. Needs Chrome, Edge or Chromium; skips when none
// starts. The packages, the classes and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { angularPackage } from '../../../../src/compile/domain/front/angular/front.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import type { PackageSource } from '../../../../src/compile/ports/source.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, packageOf } from '../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../helpers/parity.ts';
import { parser } from '../../helpers/tiny-ir.ts';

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

const CORE = "import * as i0 from '@tiny/core';";

/** A directive with two selectors and no input, which writes on its element as it starts. */
const glint = (name: string): string =>
  declaration(
    `class ${name}`,
    'Directive',
    ['selector: "[wd-glint], [wd-glint-deep]"'],
    [
      '_element = inject(ElementRef);',
      'ngOnInit() {',
      "  this._element.nativeElement.setAttribute('data-glint', 'on');",
      '}',
    ],
  );

/** A tile whose view puts the directive's second selector on its body, with nothing bound to it. */
const TILE = declaration(
  'class TinyTile',
  'Component',
  drawn(
    'wd-tile',
    '<div class="wd-tile-body" wd-glint-deep tabindex="-1" [attr.data-at]="_at()"></div>',
  ),
  // A method whose local keeps the member open: the view reads it from the class.
  ['_at() {', '  const at = 1;', '  return at;', '}'],
);

/** The markup of the tile of the package `lines` make, beside `bases`, drawn in a real page. */
async function tileOf(
  page: BrowserSession,
  lines: string[],
  exported: string[],
  bases: PackageSource[],
): Promise<string> {
  const source = packageOf('wd-live', [CORE, ...lines], exported);
  const compiled = describeIr(angularPackage.ir({ source, bases }, parser), noValues);
  const [first] = componentOf(compiled, 'TinyTile').examples;
  assert.ok(first, 'TinyTile has an example');
  return drawLive(page, compiled, 'TinyTile', { ...first, code: '<TinyTile />', imports: [] });
}

test('a directive of the package an element matches by a bare attribute, with no input bound, is made on that element and writes on it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const tile = await tileOf(
    page,
    ["import { ElementRef, inject } from '@tiny/core';", glint('TinyGlint'), TILE],
    ['TinyGlint', 'TinyTile'],
    [],
  );
  assert.match(tile, /<div class="wd-tile-body"[^>]* data-glint="on"/, tile);
});

test('a directive of a base package an element matches by a bare attribute is made on that element from the module the kit carries', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const base = packageOf(
    'wd-live-base',
    [CORE, "import { ElementRef, inject } from '@tiny/core';", glint('TinyBaseGlint')],
    ['TinyBaseGlint'],
  );
  const tile = await tileOf(page, [TILE], ['TinyTile'], [base]);
  assert.match(tile, /<div class="wd-tile-body"[^>]* data-glint="on"/, tile);
});

/** A wick: a class for its one input, two for its two states, an object of names, and three styles. */
const WICK = declaration(
  'class TinyWick',
  'Directive',
  [
    'selector: "[wd-wick]"',
    'inputs: { round: "round" }',
    'host: { properties: { "class": "_looks()", "class.wd-wick-flat": "!round", "class.wd-wick-lit": "lit()", "class.wd-wick-out": "out()", "style.line-height": "\'inherit\'", "style.color": "lit() ? \'red\' : null", "style.opacity": "out() ? 0.5 : null" } }',
  ],
  [
    'round = false;',
    'lit = signal(false);',
    'out = signal(false);',
    'ngOnInit() {',
    '  this.out.set(true);',
    '}',
    '_looks() {',
    "  const looks = { 'wd-wick-long': true, 'wd-wick-short': false };",
    '  return looks;',
    '}',
  ],
);

test("the classes and styles a directive's host binds read an input and a signal by what each holds, and an object of names by the ones that hold", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const tile = await tileOf(
    page,
    [
      "import { signal } from '@tiny/core';",
      WICK,
      declaration(
        'class TinyTile',
        'Component',
        drawn(
          'wd-tile',
          '<div class="wd-tile-body" wd-wick [round]="true" [attr.data-at]="_at()"></div>',
        ),
        ['_at() {', '  const at = 1;', '  return at;', '}'],
      ),
    ],
    ['TinyWick', 'TinyTile'],
    [],
  );
  // Failed while an input read as nothing (`wd-wick-flat` stood there), a signal as the function
  // that reads it (`wd-wick-lit` too), and an object of names gave no class.
  assert.match(tile, /<div class="wd-tile-body wd-wick-long wd-wick-out"/, tile);
  // Failed while only the classes a host binds were carried: the body had no style.
  assert.match(tile, /<div [^>]*style="line-height: inherit; opacity: 0\.5;"/, tile);
});
