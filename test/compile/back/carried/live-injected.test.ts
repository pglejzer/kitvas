// What a copy that makes its class reads of a member that is null where its component stands
// alone, in a real page: an optional inject of a token no root provider gives, which a provider the
// kit carries does give there. A binding that calls a method of it is worked out on the instance,
// so an input of a nested component bound to it follows what the class's code sets. And a class
// that asks for the tag of its host gets the tag its copy draws, one that asks for its end gets it. Needs Chrome, Edge or Chromium;
// skips when none starts. The packages, the classes and their names are invented.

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
 * A watch that gives its face the tick of the step it is at, by a clock it asks for and may not
 * get: no root provider gives the clock's token, the package's provider function does. Once drawn,
 * its class moves to another step.
 */
const WATCH = packageOf(
  'wd-watch',
  [
    "import * as i0 from '@tiny/core';",
    "import { ChangeDetectorRef, InjectionToken, inject } from '@tiny/core';",
    "const TINY_CLOCK = new InjectionToken('TINY_CLOCK');",
    'function provideTinyClock() {',
    '  return [{ provide: TINY_CLOCK, useValue: { tick: (step) => step * 10 } }];',
    '}',
    declaration(
      'class TinyFace',
      'Component',
      [
        ...drawn('wd-face', '<i class="wd-face-in" [attr.data-at]="at"></i>'),
        'inputs: { at: "at" }',
      ],
      ['at = 0;'],
    ),
    declaration(
      'class TinyWatch',
      'Component',
      drawn('wd-watch', '<wd-face [at]="_clock.tick(_step)"></wd-face>'),
      [
        '_clock = inject(TINY_CLOCK, { optional: true });',
        '_redraw = inject(ChangeDetectorRef);',
        '_step = 1;',
        'ngAfterViewInit() {',
        '  setTimeout(() => {',
        '    this._step = 4;',
        '    this._redraw.markForCheck();',
        '  });',
        '}',
      ],
    ),
  ],
  ['TinyFace', 'TinyWatch', 'TINY_CLOCK', 'provideTinyClock'],
);

// Failed before: the template's reader wrote the clock as the null it is standing alone, so the
// face's input called a method of null in every drawing and never held the tick of the step the
// class had moved to, though the class of the copy did hold a clock.
test('an input of a nested component bound to a call on a member that is null standing alone follows what the carried class sets', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(WATCH), noValues);
  const [first] = componentOf(compiled, 'TinyWatch').examples;
  assert.ok(first, 'TinyWatch has an example');
  const watch = await drawLive(page, compiled, 'TinyWatch', { ...first, code: '<TinyWatch />' });
  // The tick of the step its class moved to, by the clock the carried provider gives.
  assert.match(watch, /<i [^>]*data-at="40"/, watch);
});

/**
 * A pill that stands as one of two tags, and whose class works out from the tag of its host whether
 * it is the plain one, then says so on its element.
 */
const PILL = packageOf(
  'wd-pill',
  [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, HOST_TAG_NAME, inject } from '@tiny/core';",
    declaration(
      'class TinyPill',
      'Component',
      drawn(
        'wd-pill, wd-plain-pill',
        '<span class="wd-pill-text" [attr.data-size]="_size()"><ng-content></ng-content></span>',
      ),
      [
        '_element = inject(ElementRef);',
        '_tagName = inject(HOST_TAG_NAME);',
        '_plain = false;',
        'ngOnInit() {',
        "  this._plain = this._tagName.toLowerCase() === 'wd-plain-pill';",
        "  this._element.nativeElement.setAttribute('data-plain', String(this._plain));",
        '}',
        '_size() {',
        '  const size = 1;',
        '  return size;',
        '}',
      ],
    ),
  ],
  ['TinyPill'],
);

// Failed while nothing gave a class the tag of its host: the member was lost, the step that read
// it failed, and what the class works out from its tag was lost with it.
test('a class that asks for the tag of its host gets the tag its copy draws', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(PILL), noValues);
  const [first] = componentOf(compiled, 'TinyPill').examples;
  assert.ok(first, 'TinyPill has an example');
  const code = '<TinyPill tag="wd-plain-pill">Plain</TinyPill>';
  const pill = await drawLive(page, compiled, 'TinyPill', { ...first, code });
  assert.match(pill, /<wd-plain-pill[^>]* data-plain="true"/, pill);
});

/**
 * A siren whose class asks for its end as it starts, to stop a clock then, and in the same step
 * counts who hears it: one that subscribes.
 */
const SIREN = packageOf(
  'wd-siren',
  [
    "import * as i0 from '@tiny/core';",
    "import { DestroyRef, ElementRef, EventEmitter, inject } from '@tiny/core';",
    declaration(
      'class TinySiren',
      'Component',
      drawn('wd-siren', '<i class="wd-siren-in" [attr.data-at]="_at()"></i>'),
      [
        '_element = inject(ElementRef);',
        '_end = inject(DestroyRef);',
        '_wails = new EventEmitter();',
        '_marks = [];',
        'ngOnInit() {',
        '  this._end.onDestroy(() => {',
        '    this._marks = [];',
        '  });',
        '  this._wails.subscribe(() => {});',
        "  this._element.nativeElement.setAttribute('data-heard', String(this._wails.observers.length));",
        '}',
        '_at() {',
        '  const at = this._marks.length;',
        '  return at;',
        '}',
      ],
    ),
  ],
  ['TinySiren'],
);

// Failed while nothing gave a class its end: the step that asked to run work then failed, what that
// work sets was lost, and later code of the class threw as it read it on the page. And while what a
// class emits did not say who hears it.
test('a class that asks for its end to run work then keeps what that work sets, and what it emits says who hears it', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(SIREN), noValues);
  const [first] = componentOf(compiled, 'TinySiren').examples;
  assert.ok(first, 'TinySiren has an example');
  const siren = await drawLive(page, compiled, 'TinySiren', { ...first, code: '<TinySiren />' });
  assert.match(siren, /<wd-siren[^>]* data-heard="1"/, siren);
  assert.match(siren, /<i [^>]*data-at="0"/, siren);
});
