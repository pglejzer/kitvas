// What a carried class writes on its host, in a real page: its inline styles, the classes it adds
// (and later drops) and the elements it appends reach the element the copy draws, which is its host
// once drawn; and a class finds the copies drawn in its copy's content through its content queries
// (and those of the class it extends), never what its own view draws, and what it writes on theirs
// reaches them too. Needs Chrome, Edge or Chromium; skips when none starts. The packages, the
// classes and their names are invented.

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
import { RAIL, SHELL } from '../../helpers/carried-package.ts';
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

const COMPILED = describeIr(
  irOfPackage(
    packageOf(
      'wd-bar',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, inject } from '@tiny/core';",
        declaration(
          'class TinyBar',
          'Component',
          drawn('wd-bar', '<div class="wd-bar-track" [attr.data-size]="_size()"></div>'),
          [
            '_host = inject(ElementRef).nativeElement;',
            'ngOnInit() {',
            "  this._host.style.width = '120px';",
            "  this._host.classList.add('wd-bar-ready');",
            "  this._host.classList.add('wd-bar-moving');",
            "  const mark = this._host.ownerDocument.createElement('span');",
            "  mark.className = 'wd-bar-mark';",
            '  this._host.appendChild(mark);',
            '}',
            'ngAfterViewInit() {',
            "  this._host.classList.remove('wd-bar-moving');",
            '}',
            '_size() {',
            '  const size = 1;',
            '  return size;',
            '}',
          ],
        ),
      ],
      ['TinyBar'],
    ),
  ),
  noValues,
);

test('what the class writes on its host reaches the element the copy draws: styles, classes, appended elements', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const [first] = componentOf(COMPILED, 'TinyBar').examples;
  assert.ok(first, 'TinyBar has an example');
  const drawnBar = await drawLive(page, COMPILED, 'TinyBar', { ...first, code: '<TinyBar />' });
  const root = /<wd-bar([^>]*)>(.*)<\/wd-bar>/s.exec(drawnBar);
  assert.ok(root, `the copy draws its root: ${drawnBar}`);
  const [, attributes = '', inside = ''] = root;
  assert.match(attributes, /style="width: 120px;"/);
  assert.match(attributes, /class="[^"]*\bwd-bar-ready\b/);
  // A class the class dropped once drawn leaves the element too.
  assert.doesNotMatch(attributes, /wd-bar-moving/);
  assert.match(
    inside,
    /<div class="wd-bar-track" data-size="1"><\/div><span class="wd-bar-mark"><\/span>/,
  );
});

test('a class finds the copies drawn inside it through its queries, writes on their elements, and reads its own on the page', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(RAIL), noValues);
  const [first] = componentOf(compiled, 'TinyRail').examples;
  assert.ok(first, 'TinyRail has an example');
  const code = '<TinyRail><TinyKnob /><TinyKnob /></TinyRail>';
  const drawnRail = await drawLive(page, compiled, 'TinyRail', {
    ...first,
    code,
    imports: ['TinyKnob'],
  });
  // Both knobs counted, its own element read on the page, and the first knob placed.
  assert.match(drawnRail, /<wd-rail[^>]* data-knobs="2"/);
  assert.match(drawnRail, /data-count="2"/);
  assert.match(
    drawnRail,
    /<wd-knob[^>]* style="left: 7px;"[^>]*>.*<\/wd-knob><wd-knob(?![^>]*style)/s,
  );
});

test("a content query finds what the copy is given, never what its own view draws; a base class's list query starts empty", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const compiled = describeIr(irOfPackage(SHELL), noValues);
  const [first] = componentOf(compiled, 'TinyShell').examples;
  assert.ok(first, 'TinyShell has an example');
  const bodies = (html: string): number => html.split('<wd-shell-body').length - 1;
  // Given no body, the shell keeps the one its own view draws.
  const alone = await drawLive(page, compiled, 'TinyShell', {
    ...first,
    code: '<TinyShell>Hello</TinyShell>',
  });
  assert.equal(bodies(alone), 1, alone);
  assert.match(alone, /data-marks="0"/);
  // Given one, it draws only that one.
  const given = await drawLive(page, compiled, 'TinyShell', {
    ...first,
    code: '<TinyShell><TinyShellBody /></TinyShell>',
    imports: ['TinyShellBody'],
  });
  assert.equal(bodies(given), 1, given);
});
