// What a listener of a copy that makes its class writes to a member of the class: the view sets
// the member on the instance its copy keeps, by the name the template writes, so its setter runs
// and the copy draws again with what it then reads. A two-way binding writes so when the nested
// component says its value changed. The live test needs Chrome, Edge or Chromium; it skips when
// none starts. The package, the classes and their names are invented.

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
 * A desk that shows where it is at and binds that both ways to its knob. Its `at` is a getter and a
 * setter over a field: the setter keeps the value at 5 or under. The knob, once drawn, says its
 * value changed to 7. A method of the knob whose local keeps the member open has its copy make its
 * class.
 */
const DESK = packageOf(
  'wd-desk',
  [
    "import * as i0 from '@tiny/core';",
    "import { EventEmitter } from '@tiny/core';",
    declaration(
      'class TinyKnob',
      'Component',
      [
        ...drawn('wd-knob', '<b class="wd-knob-in" [attr.data-on]="_on()"></b>'),
        'inputs: { at: "at" }',
        'outputs: { atChange: "atChange" }',
      ],
      [
        'at = 0;',
        'atChange = new EventEmitter();',
        'ngAfterViewInit() {',
        '  setTimeout(() => this.atChange.emit(7));',
        '}',
        '_on() {',
        '  const on = 1;',
        '  return on;',
        '}',
      ],
    ),
    declaration(
      'class TinyDesk',
      'Component',
      drawn(
        'wd-desk',
        '<wd-knob [(at)]="at"></wd-knob><i class="wd-desk-in" [attr.data-at]="at"></i>',
      ),
      [
        '_held = 1;',
        'get at() {',
        '  return this._held;',
        '}',
        'set at(value) {',
        '  this._held = value > 5 ? 5 : value;',
        '}',
      ],
    ),
  ],
  ['TinyKnob', 'TinyDesk'],
);

const COMPILED = describeIr(irOfPackage(DESK), noValues);

test('the view of a copy that makes its class writes a two-way binding as a write on its instance, by the member the template names', () => {
  const view = COMPILED.files.find((file) => file.path === 'components/TinyDesk.tsx')?.text ?? '';
  assert.match(view, /onAtChange: \(\$event: unknown\) => \{\s+write\(\$made, "at", \$event\);/);
  assert.match(view, /^import \{ [^}]*\bwrite \} from '\.\/carried\/runtime';$/m, view);
  // The target is the member, never the field its getter returns.
  assert.doesNotMatch(view, /math\("="/, view);
});

// Failed before: the view wrote the write as an operator that works nothing out, on the field the
// getter returns, read from a copy of what the instance answers. Nothing was set on the instance,
// so the desk stayed at 1 whatever its knob said.
test('a two-way binding of a copy that makes its class sets the member on its instance, through its setter, and the copy draws what it then reads', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(COMPILED, 'TinyDesk').examples;
  assert.ok(first, 'TinyDesk has an example');
  const desk = await drawLive(page, COMPILED, 'TinyDesk', { ...first, code: '<TinyDesk />' });
  // The knob said 7; the desk's setter keeps 5.
  assert.match(desk, /<i [^>]*data-at="5"/, desk);
});
