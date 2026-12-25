// A `(focus)` or `(blur)` of a template runs when its element itself gains or loses focus, not when a
// descendant does (the framework's event does not bubble; the React prop it becomes does), and so do
// `(load)` and `(error)`; each other event of an element reaches its listener. Drawn in a real page,
// where a class focuses its own elements. Skips when this machine has no browser. The
// package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { BrowserSession } from '../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { NO_BROWSER, openSession } from '../../../checks/adapters/site.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../helpers/parity.ts';

let session: BrowserSession | undefined;
before(async () => {
  session = await openSession();
});
after(async () => {
  await session?.close();
  await stopDrawing();
});

const SET = (name: string, value: string): string =>
  `$event.currentTarget.setAttribute('${name}', '${value}')`;

/** The markup of `name`, a component of a package that runs `start` once its element is drawn. */
async function drawnOf(
  page: BrowserSession,
  name: string,
  tag: string,
  template: string,
  start: string,
): Promise<string> {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, inject } from '@tiny/core';",
    'function elementOf(handle) { return handle instanceof ElementRef ? handle.nativeElement : handle; }',
    // The view calls a method of the class, so the copy carries the class that moves the focus.
    declaration(
      `class ${name}`,
      'Component',
      drawn(tag, `<i [attr.data-mark]="_mark()"></i>${template}`),
      [
        '_mark() { return "on"; }',
        '_host = elementOf(inject(ElementRef));',
        'ngAfterViewInit() {',
        `  setTimeout(() => { const root = this._host; ${start} }, 0);`,
        '}',
      ],
    ),
  ];
  const compiled = describeIr(irOfPackage(packageOf(tag, lines, [name])), noValues);
  const [first] = componentOf(compiled, name).examples;
  assert.ok(first, `${name} has an example`);
  return drawLive(page, compiled, name, { ...first, code: `<${name} />` });
}

test('a (focus) on a list does not run when a link inside it gains focus; one on the link does', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const html = await drawnOf(
    session,
    'TinyFocusList',
    'wd-focus-list',
    `<ul class="wd-list" tabindex="0" (focus)="${SET('data-heard', 'list')}"><li><a class="wd-link" tabindex="-1" href="#" (focus)="${SET('data-leaf', 'link')}">one</a></li></ul>`,
    "root.querySelector('.wd-link').dispatchEvent(new FocusEvent('focusin', { bubbles: true }));",
  );
  assert.match(html, /data-leaf="link"/, html);
  assert.doesNotMatch(html, /data-heard/, html);
});

test('a (blur) on a wrapper does not run when an input inside it loses focus; one on the input does', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const html = await drawnOf(
    session,
    'TinyBlurBox',
    'wd-blur-box',
    `<div class="wd-box" (blur)="${SET('data-left', 'box')}"><input class="wd-in" (blur)="${SET('data-out', 'input')}"></div>`,
    "root.querySelector('.wd-in').dispatchEvent(new FocusEvent('focusout', { bubbles: true }));",
  );
  assert.match(html, /data-out="input"/, html);
  assert.doesNotMatch(html, /data-left/, html);
});

test('an (error) of a picture runs, and not on the element around it', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const html = await drawnOf(
    session,
    'TinyPicture',
    'wd-picture',
    `<div class="wd-frame" (error)="${SET('data-heard', 'frame')}"><img alt="" src="data:," (error)="${SET('data-broken', 'yes')}"></div>`,
    '',
  );
  assert.match(html, /data-broken="yes"/, html);
  assert.doesNotMatch(html, /data-heard/, html);
});

test('each event of a pointer, a wheel and a dragged thing reaches the element that listens', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const events = ['mouseover', 'mouseout', 'wheel', 'dragover', 'dragleave', 'drop', 'touchend'];
  const html = await drawnOf(
    session,
    'TinyDropArea',
    'wd-drop-area',
    `<div class="wd-area" ${events.map((name) => `(${name})="${SET(`data-${name}`, 'yes')}"`).join(' ')}></div>`,
    `for (const name of ${JSON.stringify(events).replaceAll('"', "'")}) root.querySelector('.wd-area').dispatchEvent(new Event(name, { bubbles: true }));`,
  );
  for (const name of events) assert.match(html, new RegExp(`data-${name}="yes"`), html);
});
