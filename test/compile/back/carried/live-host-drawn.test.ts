// The host of a carried class is the element its copy draws, from the class's first step, in a
// real page: a class that keeps its element as it is made and listens there, itself or through the
// framework's renderer, hears what is sent from the drawn element; one that asks the element it kept whether it holds the target of what the page
// hears finds a press inside the drawn element; and an attribute it put on its element as it was
// made, taken off the drawn element later, stays off when the copy draws again. Needs Chrome, Edge
// or Chromium; skips when none starts. The packages, the classes and their names are invented.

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

/** A method of a class whose local keeps the member open: the view reads it from the class. */
const AT = ['_at() {', '  const at = 1;', '  return at;', '}'];

/** The markup of the component `name`, alone in the package its `members` and `template` make, drawn in a real page. */
async function drawnOf(
  page: BrowserSession,
  name: string,
  tag: string,
  template: string,
  members: string[],
): Promise<string> {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { ChangeDetectorRef, ElementRef, Renderer2, inject } from '@tiny/core';",
    declaration(`class ${name}`, 'Component', drawn(tag, template), [...members, ...AT]),
  ];
  const compiled = describeIr(irOfPackage(packageOf(tag, lines, [name])), noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code: `<${name} />` });
}

test('a class that keeps its element as it is made and listens there hears what is sent from the drawn element', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const bell = await drawnOf(
    page,
    'TinyBell',
    'wd-bell',
    '<i class="wd-bell-in" [attr.data-at]="_at()"></i>',
    [
      '_host = inject(ElementRef).nativeElement;',
      // What it hears, it writes on the element on the page.
      "_heard = this._host.addEventListener('wd-ring', () => document.querySelector('wd-bell').setAttribute('data-heard', 'ring'));",
      'ngAfterViewInit() {',
      "  setTimeout(() => document.querySelector('wd-bell').dispatchEvent(new Event('wd-ring')));",
      '}',
    ],
  );
  assert.match(bell, /<wd-bell[^>]* data-heard="ring"/, bell);
});

test("a class that listens on the element it kept through the framework's renderer, as it is made, hears what is sent from the drawn element", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const drum = await drawnOf(
    page,
    'TinyDrum',
    'wd-drum',
    '<i class="wd-drum-in" [attr.data-at]="_at()"></i>',
    [
      '_host = inject(ElementRef).nativeElement;',
      '_renderer = inject(Renderer2);',
      "_heard = this._renderer.listen(this._host, 'wd-beat', () => document.querySelector('wd-drum').setAttribute('data-heard', 'beat'));",
      'ngAfterViewInit() {',
      "  setTimeout(() => document.querySelector('wd-drum').dispatchEvent(new Event('wd-beat')));",
      '}',
    ],
  );
  assert.match(drum, /<wd-drum[^>]* data-heard="beat"/, drum);
});

test('a listener of the page made with the class, which asks the element the class kept whether it holds the target, finds a press inside the drawn element', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const door = await drawnOf(
    page,
    'TinyDoor',
    'wd-door',
    '<i class="wd-door-knob" [attr.data-at]="_at()"></i>',
    [
      '_host = inject(ElementRef).nativeElement;',
      "_heard = document.addEventListener('wd-press', (event) => this._host.contains(event.target) && event.target.setAttribute('data-found', 'yes'));",
      'ngAfterViewInit() {',
      "  setTimeout(() => document.querySelector('.wd-door-knob').dispatchEvent(new Event('wd-press', { bubbles: true })));",
      '}',
    ],
  );
  assert.match(door, /<i class="wd-door-knob"[^>]* data-found="yes"/, door);
});

test('an attribute the class put on its element as it was made, taken off the drawn element later, stays off when the copy draws again', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const tag = await drawnOf(
    page,
    'TinyTag',
    'wd-tag',
    '<i class="wd-tag-in" [attr.data-at]="_at()"></i>',
    [
      '_host = inject(ElementRef).nativeElement;',
      '_redraw = inject(ChangeDetectorRef);',
      "_fresh = this._host.setAttribute('data-wd-fresh', '');",
      // Other code takes the attribute off the element on the page, then the copy draws again.
      'ngAfterViewInit() {',
      '  setTimeout(() => {',
      "    const on = document.querySelector('wd-tag');",
      "    on.setAttribute('data-wd-was', String(on.hasAttribute('data-wd-fresh')));",
      "    on.removeAttribute('data-wd-fresh');",
      '    this._redraw.markForCheck();',
      '  });',
      '}',
    ],
  );
  assert.match(tag, /<wd-tag[^>]* data-wd-was="true"/, tag);
  assert.doesNotMatch(tag, /data-wd-fresh/, tag);
});
