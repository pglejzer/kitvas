// An element's motion, drawn in a real page: an element made with entering classes holds them until
// its animation ends, or for no time when it has none; an element removed with leaving classes stays
// in the page with them until its animation ends; a handler of either is called with the element and
// a function that ends it. The class writes what it saw on its host, and keeps the page changing
// for a while, so the drawing is read once every motion is over. Skips when this machine has no
// browser. The package, the classes and their names are invented.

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

/**
 * The markup of `TinyPane`, drawn as `wd-pane` by `template` with `sheet` in the page; `start` runs
 * once its view is drawn, with `root` its host, and `members` are more of its class. Its host's
 * `data-tick` changes every 20 ms for 400 ms, so the drawing is read after that.
 */
async function drawnOf(
  page: BrowserSession,
  template: string,
  sheet: string,
  start: string,
  members: string[] = [],
): Promise<string> {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, inject, signal } from '@tiny/core';",
    'function elementOf(handle) { return handle instanceof ElementRef ? handle.nativeElement : handle; }',
    // The view calls a method of the class, so the copy makes the class.
    declaration(
      'class TinyPane',
      'Component',
      drawn('wd-pane', `<i [attr.data-mark]="_mark()"></i>${template}`),
      [
        '_mark() { return "on"; }',
        '_host = elementOf(inject(ElementRef));',
        '_open = signal(true);',
        'ngAfterViewInit() {',
        '  const root = this._host;',
        '  let tick = 0;',
        "  const ticking = setInterval(() => root.setAttribute('data-tick', String(++tick)), 20);",
        '  setTimeout(() => clearInterval(ticking), 400);',
        `  ${start}`,
        '}',
        ...members,
      ],
    ),
  ];
  const compiled = describeIr(irOfPackage(packageOf('wd-pane', lines, ['TinyPane'])), noValues);
  const [first] = componentOf(compiled, 'TinyPane').examples;
  assert.ok(first, 'TinyPane has an example');
  return drawLive(page, compiled, 'TinyPane', { ...first, code: '<TinyPane />' }, sheet);
}

/** Writes the classes the `.wd-box` element holds now on the host, as `data-<name>`. */
const SEEN = (name: string): string =>
  `root.setAttribute('data-${name}', root.querySelector('.wd-box')?.className ?? 'gone');`;

/** A sheet whose `name` class runs a short animation. */
const ANIMATED = (name: string): string =>
  `.${name} { animation: wd-turn 120ms linear; } @keyframes wd-turn { from { opacity: 0.2; } to { opacity: 1; } }`;

// Failed while the entering binding was left open: the element never held its entering classes.
test('an element made with entering classes holds them until its animation ends', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const html = await drawnOf(
    session,
    `<div class="wd-box" [animate.enter]="'wd-in'"><span>x</span></div>`,
    ANIMATED('wd-in'),
    SEEN('first'),
  );
  assert.match(html, /data-first="wd-box wd-in"/, html);
  assert.match(html, /<div class="wd-box">/, html);
});

test('an element made with entering classes and no animation holds them for no time', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const html = await drawnOf(
    session,
    `<div class="wd-box" [animate.enter]="'wd-in wd-soft'"><span>x</span></div>`,
    '',
    SEEN('first'),
  );
  assert.match(html, /data-first="wd-box wd-in wd-soft"/, html);
  assert.match(html, /<div class="wd-box">/, html);
});

// Failed while the leaving binding was left open: the element went at once, with no leaving class.
test('an element removed with leaving classes stays with them until its animation ends, then goes', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const html = await drawnOf(
    session,
    `@if (_open()) {<div class="wd-box" [animate.leave]="'wd-out'"><span>x</span></div>}`,
    ANIMATED('wd-out'),
    `setTimeout(() => { this._open.set(false); setTimeout(() => { ${SEEN('leaving')} }, 40); });`,
  );
  assert.match(html, /data-leaving="wd-box wd-out"/, html);
  assert.doesNotMatch(html, /<div class="wd-box/, html);
});

test('a handler of leaving is called with the element, which stays until the handler ends it', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const html = await drawnOf(
    session,
    '@if (_open()) {<div class="wd-box" (animate.leave)="_gone($event)"><span>x</span></div>}',
    '',
    `setTimeout(() => { this._open.set(false); setTimeout(() => { ${SEEN('leaving')} }, 40); });`,
    [
      '_gone(event) {',
      "  event.target.classList.add('wd-held');",
      '  setTimeout(() => event.animationComplete(), 120);',
      '}',
    ],
  );
  assert.match(html, /data-leaving="wd-box wd-held"/, html);
  assert.doesNotMatch(html, /<div class="wd-box/, html);
});

test('a handler of entering is called with the element as it is made', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const html = await drawnOf(
    session,
    '<div class="wd-box" (animate.enter)="_shown($event)"><span>x</span></div>',
    '',
    '',
    ['_shown(event) {', "  event.target.setAttribute('data-shown', 'yes');", '}'],
  );
  assert.match(html, /<div class="wd-box" data-shown="yes">/, html);
});
