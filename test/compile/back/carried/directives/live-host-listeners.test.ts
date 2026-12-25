// The listeners the host of a directive binds, on the element of a copy's view that makes it, in a
// real page: a press reaches the directive's method and through it the class of the view around it,
// once a press however often the copy drew; one a base class binds and one on the window are heard
// too, what a handler writes is set on the directive, and one that returns false keeps the page
// from its default; and a directive whose element left the page hears nothing. Needs Chrome, Edge or
// Chromium; skips when none starts. The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, type TestContext, test } from 'node:test';
import { createPlaywrightBrowser } from '../../../../../src/checks/adapters/browser/playwright-browser.ts';
import type { BrowserSession } from '../../../../../src/checks/ports/browser.ts';
import { describeIr } from '../../../../../src/compile/index.ts';
import { KitvasError, PLUGIN_ROOT } from '../../../../../src/shared/index.ts';
import { NO_BROWSER } from '../../../../checks/adapters/site.ts';
import { tempDir } from '../../../../helpers/tmp.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { drawLive, stopDrawing } from '../../../helpers/parity.ts';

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
 * A panel that counts the presses of its knob, says each one, and holds the knob until the third;
 * the knob is a button only its directive listens on, a part of whose listeners its base binds.
 */
const COMPILED = describeIr(
  irOfPackage(
    packageOf(
      'wd-panel',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, EventEmitter, inject } from '@tiny/core';",
        declaration(
          'class TinyKnobBase',
          'Directive',
          ['selector: "[wd-knob-base]"', 'host: { listeners: { "keydown": "_typed($event)" } }'],
          [
            '_element = inject(ElementRef).nativeElement;',
            'lit = false;',
            '_typed(event) {',
            "  this._element.setAttribute('data-typed', event.key + ' ' + this.lit);",
            '}',
          ],
        ),
        declaration(
          'class TinyKnob extends TinyKnobBase',
          'Directive',
          [
            'selector: "[wd-knob]"',
            'usesInheritance: true',
            'host: { listeners: { "click": "_pressed()", "contextmenu": "_asked()", "focusin": "lit = true", "window:wd-tick": "_ticked()", "keyup.enter": "_said(\'enter\')", "keyup.shift.enter": "_said(\'back\')", "window:keyup.escape": "_said(\'out\')" } }',
          ],
          [
            '_panel = inject(TinyPanel);',
            '_pressed() {',
            '  const panel = this._panel;',
            '  panel.count();',
            '}',
            '_asked() {',
            '  const goesOn = false;',
            '  return goesOn;',
            '}',
            '_ticked() {',
            '  const panel = this._panel;',
            "  panel.said.emit('tick');",
            '}',
            '_said(word) {',
            '  const panel = this._panel;',
            '  panel.said.emit(word);',
            '}',
          ],
        ),
        declaration(
          'class TinyPanel',
          'Component',
          [
            ...drawn(
              'wd-panel',
              '<b class="wd-panel-count" [attr.data-count]="_counted()"></b>@if (_holds()) {<button type="button" class="wd-panel-knob" wd-knob></button>}',
            ),
            'outputs: { said: "said" }',
          ],
          [
            'said = new EventEmitter();',
            '_presses = 0;',
            'count() {',
            '  this._presses += 1;',
            '  this.said.emit(this._presses);',
            '}',
            '_counted() {',
            '  const presses = this._presses;',
            '  return presses;',
            '}',
            '_holds() {',
            '  const holds = this._presses < 3;',
            '  return holds;',
            '}',
          ],
        ),
      ],
      ['TinyKnobBase', 'TinyKnob', 'TinyPanel'],
    ),
  ),
  noValues,
);

/**
 * The page once the panel is drawn and each of `steps` has run in turn, the copy drawing between
 * them: `knob()` is the knob on the page, `say` adds a word to the page's output, as the panel does
 * with what it says.
 */
function played(page: BrowserSession, steps: string[]): Promise<string> {
  const [first] = componentOf(COMPILED, 'TinyPanel').examples;
  assert.ok(first, 'TinyPanel has an example');
  const say = "(word) => { document.querySelector('output').append(word + ' '); }";
  const run = steps.reduceRight((next, step) => `setTimeout(() => { ${step}; ${next} }, 50);`, '');
  const start = `(node) => { if (node === null) return; const say = ${say}; const knob = () => node.querySelector('button'); let kept; ${run} }`;
  const code = `<div ref={${start}}><TinyPanel onSaid={${say}} /><output /></div>`;
  return drawLive(page, COMPILED, 'TinyPanel', { ...first, code });
}

// Failed while a directive's host listeners were left out of the copy: the press reached no one.
test("a press on an element a directive is made on reaches the directive's method, and through it the class around it, once a press after each drawing", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const panel = await played(page, ['knob().click()', 'knob().click()']);
  assert.match(panel, /<b [^>]*data-count="2"/, panel);
  assert.match(panel, /<output>1 2 <\/output>/, panel);
});

test("a listener a directive's base binds, one on the window and one that writes a member are heard, and one that returns false keeps the page from its default", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const panel = await played(page, [
    "knob().dispatchEvent(new Event('focusin'))",
    "knob().dispatchEvent(new KeyboardEvent('keydown', { key: 'a' }))",
    "window.dispatchEvent(new Event('wd-tick'))",
    "say(knob().dispatchEvent(new Event('contextmenu', { cancelable: true })))",
  ]);
  // Failed before: none of them was heard, and the last said true.
  assert.match(panel, /<button [^>]*data-typed="a true"/, panel);
  assert.match(panel, /<output>tick false <\/output>/, panel);
});

test("a directive's host listeners with a key filter run for their keys, on the element and on the window", async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const released = (given: string): string =>
    `knob().dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, ${given} }))`;
  const panel = await played(page, [
    released("key: 'Enter'"),
    released("key: 'x'"),
    released("key: 'Enter', shiftKey: true"),
    released("key: 'Escape'"),
  ]);
  // Failed before: each waited for an event named with its filter, which no press sends.
  assert.match(panel, /<output>enter back out <\/output>/, panel);
});

test('a directive whose element left the page hears nothing more, on the element or on the window', async (t) => {
  const page = await opened(t);
  if (page === undefined) return;
  const panel = await played(page, [
    'kept = knob(); kept.click()',
    'kept.click()',
    'kept.click()',
    "kept.click(); window.dispatchEvent(new Event('wd-tick'))",
  ]);
  // Failed before: the knob stayed, as no press was heard. A listener left on says 4 and tick.
  assert.doesNotMatch(panel, /<button/, panel);
  assert.match(panel, /<output>1 2 3 <\/output>/, panel);
});
