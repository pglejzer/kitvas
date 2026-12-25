// A template's `this` and a pipe of the package, in a real page: `this` is the copy's instance of
// its class, given in an object to a method of the class or alone to a part; a value through a pipe
// is what the pipe's transform returns for it and its arguments, the pipe made once for each
// place of the view with what it injects, and a bound inner markup is the element's markup. Needs Chrome, Edge or
// Chromium; skips when none starts. The packages, the classes and their names are invented.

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

/**
 * The markup of `name`, of the package `lines` make, drawn in a real page with the example `code`;
 * the component is left with nothing open.
 */
async function drawnOf(
  page: BrowserSession,
  lines: string[],
  exported: string[],
  name: string,
  code: string,
): Promise<string> {
  const head = ["import * as i0 from '@tiny/core';", ...lines];
  const compiled = describeIr(irOfPackage(packageOf('wd-live', head, exported)), noValues);
  const component = componentOf(compiled, name);
  assert.deepEqual(component.open, [], `${name} leaves nothing open`);
  const [first] = component.examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code });
}

test("a template's `this` is the copy's instance: given in an object to a method of the class, and alone to a part", async (t) => {
  // Failed while a bare `this` was not read: the method was given nothing in its place, and the
  // part no instance, so neither showed the instance's label.
  const page = await opened(t);
  if (page === undefined) return;
  const rack = await drawnOf(
    page,
    [
      declaration(
        'class TinyKey',
        'Component',
        [
          ...drawn(
            'wd-key',
            '<b class="wd-key">{{ shown }}</b><i class="wd-key-owner">{{ owner?.label }}</i>',
          ),
          'inputs: { shown: "shown", owner: "owner" }',
        ],
        ['shown = null;', 'owner = null;'],
      ),
      declaration(
        'class TinyRack',
        'Component',
        drawn('wd-rack', '<wd-key [shown]="pick({ owner: this, at: 1 })" [owner]="this"></wd-key>'),
        ["label = 'kept';", 'pick(given) {', '  return given.owner.label + given.at;', '}'],
      ),
    ],
    ['TinyKey', 'TinyRack'],
    'TinyRack',
    '<TinyRack />',
  );
  assert.match(rack, /<b class="wd-key"[^>]*>kept1<\/b>/, rack);
  assert.match(rack, /<i class="wd-key-owner"[^>]*>kept<\/i>/, rack);
});

test("a value through a pipe of the package draws what the pipe's transform returns for it", async (t) => {
  // Failed while a pipe was not read: the text was an unknown part, and the copy drew nothing.
  const page = await opened(t);
  if (page === undefined) return;
  const name = await drawnOf(
    page,
    [
      declaration(
        'class TinyUpper',
        'Pipe',
        ['name: "wdUpper"'],
        ['transform(value) {', "  return String(value ?? '').toUpperCase();", '}'],
      ),
      declaration(
        'class TinyName',
        'Component',
        [
          ...drawn('wd-name', '<b class="wd-name">{{ name | wdUpper }}</b>'),
          'inputs: { name: "name" }',
        ],
        ['name = null;'],
      ),
    ],
    ['TinyName'],
    'TinyName',
    '<TinyName name="ada" />',
  );
  assert.match(name, /<b class="wd-name"[^>]*>ADA<\/b>/, name);
});

test('a pipe that keeps what it was given last is made once for each place of the view that names it', async (t) => {
  // Failed while one pipe served the whole view: each place handed it another place's value.
  const page = await opened(t);
  if (page === undefined) return;
  const pair = await drawnOf(
    page,
    [
      declaration(
        'class TinyKeep',
        'Pipe',
        ['name: "wdKeep"'],
        [
          '_kept = null;',
          '_turns = 0;',
          'transform(value) {',
          '  if (value !== this._kept) this._turns += 1;',
          '  this._kept = value;',
          '  return value + this._turns;',
          '}',
        ],
      ),
      declaration(
        'class TinyPair',
        'Component',
        [
          ...drawn(
            'wd-pair',
            '<b class="wd-pair-one">{{ one | wdKeep }}</b><i class="wd-pair-two">{{ two | wdKeep }}</i>',
          ),
          'inputs: { one: "one", two: "two" }',
        ],
        ['one = null;', 'two = null;'],
      ),
    ],
    ['TinyPair'],
    'TinyPair',
    '<TinyPair one="a" two="b" />',
  );
  assert.match(pair, /<b class="wd-pair-one"[^>]*>a1<\/b>/, pair);
  assert.match(pair, /<i class="wd-pair-two"[^>]*>b1<\/i>/, pair);
});

test("a pipe given an argument, that injects a service of the package and the framework's sanitizer and checks the platform is the browser, draws the markup it returns inside the element bound to it", async (t) => {
  // Failed while a pipe was not read, while a bound inner markup was drawn as a property React
  // ignores, and while the framework's platform check was not carried: its call threw and the
  // element stayed empty.
  const page = await opened(t);
  if (page === undefined) return;
  const note = await drawnOf(
    page,
    [
      "import { PLATFORM_ID, inject } from '@tiny/core';",
      "import { isPlatformBrowser } from '@tiny/common';",
      "import { DomSanitizer } from '@tiny/platform';",
      [
        'class TinyMarkup {',
        '  wrap(value, tag) {',
        "    return '<' + tag + '>' + value + '</' + tag + '>';",
        '  }',
        '  static ɵprov = i0.ɵɵngDeclareInjectable({ minVersion: "12.0.0", version: "22.0.0", ngImport: i0, type: TinyMarkup, providedIn: \'root\' });',
        '}',
      ].join('\n'),
      declaration(
        'class TinyTrust',
        'Pipe',
        ['name: "wdTrust"'],
        [
          '_platform = inject(PLATFORM_ID);',
          '_markup = inject(TinyMarkup);',
          '_clean = inject(DomSanitizer);',
          'transform(value, tag) {',
          '  if (!isPlatformBrowser(this._platform)) return value;',
          '  return this._clean.bypassSecurityTrustHtml(this._markup.wrap(value, tag));',
          '}',
        ],
      ),
      declaration(
        'class TinyNote',
        'Component',
        [
          ...drawn('wd-note', `<span class="wd-note" [innerHTML]="label | wdTrust:'em'"></span>`),
          'inputs: { label: "label" }',
        ],
        ['label = null;'],
      ),
    ],
    ['TinyNote'],
    'TinyNote',
    '<TinyNote label="hi" />',
  );
  assert.match(note, /<span class="wd-note"[^>]*><em>hi<\/em><\/span>/, note);
});
