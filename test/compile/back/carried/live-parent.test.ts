// A part the package's run held whole in the parent its class needs, in a real page: its copy
// stands in the copy of that parent, the parent's input that takes a component of the package is
// given the copy of that component standing after it, and the part's class reads its parent and,
// through it, that component's instance. And what a class's own providers give is one instance for
// the class and the parts that stand in it, and a part finds the class of the copy around it that
// gives what it asks for. Needs Chrome, Edge or Chromium; skips when none starts.
// The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import type { Compiled } from '../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../checks/adapters/site.ts';
import { tempDir } from '../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { NAVS } from '../../helpers/carried-package.ts';
import {
  componentIn,
  declaration,
  drawn,
  irOfPackage,
  packageOf,
} from '../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../helpers/parity.ts';
import { pressed } from '../../helpers/pressed.ts';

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

/** What the run drew of the link at rest: the nav it stood in, held whole. */
const LINK_IN_NAV =
  '<wd-nav><div class="wd-nav-links"><wd-nav-link data-kv-scope="TinyNavLink" aria-controls="wd-nav-panel-7"><span class="wd-nav-link-text">Tiny nav link</span></wd-nav-link></div></wd-nav>';

test("a part held whole stands in its parent's copy, given the component its input takes: the part's class reads that component through its parent", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(NAVS), noValues, (name, index) =>
    name === 'TinyNavLink' && index === 0
      ? { html: LINK_IN_NAV, values: {}, whole: true }
      : undefined,
  );
  const [first] = componentOf(compiled, 'TinyNavLink').examples;
  assert.ok(first, 'TinyNavLink has an example');
  assert.match(first.code, /^<TinyNav panel=\{TinyNavPanel\}><TinyNavLink\b/);
  assert.match(first.code, /<\/TinyNav><TinyNavPanel \/>$/);
  const link = await drawLive(page, compiled, 'TinyNavLink', first);
  assert.match(link, /<wd-nav-link[^>]* aria-controls="wd-nav-panel-7"/, link);
});

/** Tabs whose own providers list a choice: the tabs set it as they start, and each tab reads it. */
const TABS = packageOf(
  'wd-tabs',
  [
    "import * as i0 from '@tiny/core';",
    "import { inject, signal } from '@tiny/core';",
    "class TinyChoice { picked = signal('none'); }",
    declaration(
      'class TinyTab',
      'Component',
      drawn('wd-tab', '<i class="wd-tab-in" [attr.data-at]="_at()"></i>'),
      [
        '_choice = inject(TinyChoice);',
        '_at() {',
        '  const at = this._choice.picked();',
        '  return at;',
        '}',
      ],
    ),
    declaration(
      'class TinyTabs',
      'Component',
      [
        ...drawn(
          'wd-tabs',
          '<div class="wd-tabs-in" [attr.data-at]="_at()"><ng-content></ng-content></div>',
        ),
        'providers: [TinyChoice]',
      ],
      [
        '_choice = inject(TinyChoice);',
        'ngOnInit() {',
        "  this._choice.picked.set('second');",
        '}',
        '_at() {',
        '  const at = this._choice.picked();',
        '  return at;',
        '}',
      ],
    ),
  ],
  ['TinyTab', 'TinyTabs'],
);

test('a class and the parts that stand in it share the one instance its own providers give', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(TABS), noValues);
  const [first] = componentOf(compiled, 'TinyTabs').examples;
  assert.ok(first, 'TinyTabs has an example');
  const tabs = await drawLive(page, compiled, 'TinyTabs', {
    ...first,
    code: '<TinyTabs><TinyTab /><TinyTab /></TinyTabs>',
    imports: ['TinyTab', 'TinyTabs'],
  });
  assert.match(tabs, /<div [^>]*data-at="second"/, tabs);
  // Failed while each ask made a choice of its own: both tabs read "none", what a new one holds.
  assert.equal(tabs.match(/<i [^>]*data-at="second"/g)?.length, 2, tabs);
});

/** Folds that ask for the stack around them, past themselves; the stack's view reads no member of its class. */
const STACK = packageOf(
  'wd-stack',
  [
    "import * as i0 from '@tiny/core';",
    "import { InjectionToken, inject } from '@tiny/core';",
    "const TINY_STACK = new InjectionToken('TinyStack');",
    declaration(
      'class TinyFold',
      'Component',
      [
        ...drawn(
          'wd-fold',
          '<button class="wd-fold__head" (click)="toggle()">Fold</button><ng-content></ng-content>',
        ),
        'host: { properties: { "attr.data-open": "_open" } }',
        'providers: [{ provide: TINY_STACK, useValue: undefined }]',
      ],
      [
        '_open = false;',
        '_stack = inject(TINY_STACK, { optional: true, skipSelf: true });',
        'toggle() {',
        '  this._open = !this._open;',
        '  if (this._open && this._stack) this._stack.only(this);',
        '}',
      ],
    ),
    declaration(
      'class TinyStack',
      'Directive',
      [
        'selector: "wd-stack"',
        'providers: [{ provide: TINY_STACK, useExisting: TinyStack }]',
        'host: { classAttribute: "wd-stack" }',
      ],
      [
        '_last = null;',
        'only(fold) {',
        '  if (this._last && this._last !== fold) this._last._open = false;',
        '  this._last = fold;',
        '}',
      ],
    ),
  ],
  ['TinyFold', 'TinyStack'],
);

test('a component a class asks for from around it, by a token it gives, makes its class, though its own view reads nothing of it: opening one fold shuts the other', async (t) => {
  const ir = irOfPackage(STACK);
  // Failed while only a query, or the part that may hold one, asked for a class to be made.
  assert.equal(componentIn(ir, 'TinyStack').carried?.made, true);
  const compiled = describeIr(ir, noValues);
  const page: Compiled = {
    ...compiled,
    files: [
      ...compiled.files,
      {
        path: 'components/StackPage.tsx',
        text: [
          "import { TinyFold } from './TinyFold';",
          "import { TinyStack } from './TinyStack';",
          '',
          'export const StackPage = () => <TinyStack><TinyFold /><TinyFold /></TinyStack>;',
          '',
        ].join('\n'),
      },
    ],
  };
  const folds = await pressed(t, page, 'StackPage', '<StackPage />', [
    'wd-fold:last-child .wd-fold__head',
    'wd-fold:first-child .wd-fold__head',
  ]);
  if (folds === undefined) return;
  // Failed while the folds found no stack: both stood open.
  assert.match(folds, /<wd-fold[^>]*data-open="true".*<wd-fold[^>]*data-open="false"/, folds);
});
