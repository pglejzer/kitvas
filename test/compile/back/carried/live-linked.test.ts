// A carried class's linked signal, in a real page: what is set holds until its source changes, then
// its value is worked out from the source again, in the function form and in the object form. Needs
// Chrome, Edge or Chromium; skips when none starts. The package and the classes are invented.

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

/** The markup of a class with a linked member `_value`, drawn as `<name />`. */
async function drawnOf(page: BrowserSession, name: string, linked: string): Promise<string> {
  const compiled = describeIr(
    irOfPackage(
      packageOf(
        'wd-linked',
        [
          "import * as i0 from '@tiny/core';",
          "import { linkedSignal, signal } from '@tiny/core';",
          declaration(
            `class ${name}`,
            'Component',
            drawn(
              'wd-linked',
              '<i class="wd-linked-mark" [attr.data-said]="_said()" [attr.data-after]="_after()"></i>',
            ),
            [
              '_start = signal(1);',
              linked,
              "_said = signal('');",
              "_after = signal('');",
              'ngAfterViewInit() {',
              '  setTimeout(() => {',
              '    this._value.set(5);',
              '    this._said.set(String(this._value()));',
              '    this._start.set(2);',
              '    this._after.set(String(this._value()));',
              '  });',
              '}',
            ],
          ),
        ],
        [name],
      ),
    ),
    noValues,
  );
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code: `<${name} />` });
}

test('a linked signal in its function form holds what is set until its source changes, then follows the source again', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const markup = await drawnOf(
    page,
    'TinyLinkedPlain',
    '_value = linkedSignal(() => this._start());',
  );
  assert.match(markup, /data-said="5"/, markup);
  assert.match(markup, /data-after="2"/, markup);
});

test('a linked signal in its object form works its value out from the source, and from the source again once it changes', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const markup = await drawnOf(
    page,
    'TinyLinkedWorked',
    '_value = linkedSignal({ source: () => this._start(), computation: (value) => value * 10 });',
  );
  assert.match(markup, /data-said="5"/, markup);
  assert.match(markup, /data-after="20"/, markup);
});

test('a linked signal whose source makes a list anew at each read holds what is set until a signal the source reads changes', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const markup = await drawnOf(
    page,
    'TinyLinkedList',
    '_value = linkedSignal({ source: () => [this._start()], computation: (list) => list[0] * 10 });',
  );
  // Failed while each new list was a changed source: what was set was lost at the next read.
  assert.match(markup, /data-said="5"/, markup);
  assert.match(markup, /data-after="20"/, markup);
});
