// What a copy that makes its class reads of a member that is null where its component stands
// alone, in a real page: an optional inject of a token no root provider gives, which a provider the
// kit carries does give there. A binding that calls a method of it is worked out on the instance,
// so an input of a nested component bound to it follows what the class's code sets. Needs Chrome,
// Edge or Chromium; skips when none starts. The package, the classes and their names are invented.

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
