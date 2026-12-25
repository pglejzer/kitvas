// A listener of a template that names keys (`keydown.enter`, `keydown.shift.tab`) runs for a press of
// that key alone, held with those others and no more, beside the element's other listeners of the
// same event. Drawn in a real page, where a class presses the keys. Skips when this machine has no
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

/** What a field with `listeners`, each saying a word, heard of `presses`, in turn. */
async function heardOf(
  page: BrowserSession,
  listeners: string,
  presses: [event: string, given: KeyboardEventInit][],
): Promise<string | undefined> {
  const lines = [
    "import * as i0 from '@tiny/core';",
    "import { ElementRef, inject } from '@tiny/core';",
    'function elementOf(handle) { return handle instanceof ElementRef ? handle.nativeElement : handle; }',
    // The view calls a method of the class, so the copy carries the class that presses the keys.
    declaration(
      'class TinyKeyField',
      'Component',
      drawn(
        'wd-key-field',
        `<i [attr.data-mark]="_mark()"></i><input class="wd-field" ${listeners}>`,
      ),
      [
        '_mark() { return "on"; }',
        '_host = elementOf(inject(ElementRef));',
        '_words = [];',
        '_say(word) {',
        '  this._words.push(word);',
        "  this._host.setAttribute('data-heard', this._words.join(' '));",
        '}',
        'ngAfterViewInit() {',
        '  setTimeout(() => {',
        "    const field = this._host.querySelector('.wd-field');",
        `    for (const [event, given] of ${JSON.stringify(presses)})`,
        '      field.dispatchEvent(new KeyboardEvent(event, { bubbles: true, ...given }));',
        '  }, 0);',
        '}',
      ],
    ),
  ];
  const ir = irOfPackage(packageOf('wd-key-field', lines, ['TinyKeyField']));
  const compiled = describeIr(ir, noValues);
  const [first] = componentOf(compiled, 'TinyKeyField').examples;
  assert.ok(first, 'TinyKeyField has an example');
  const html = await drawLive(page, compiled, 'TinyKeyField', {
    ...first,
    code: '<TinyKeyField />',
  });
  return /data-heard="([^"]*)"/.exec(html)?.[1];
}

test('each listener with a key filter runs for its key, beside the others of the same event', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const heard = await heardOf(
    session,
    `(keydown)="_say('any')" (keydown.enter)="_say('enter')" (keydown.arrowdown)="_say('down')" (keydown.space)="_say('space')" (keyup.esc)="_say('out')"`,
    [
      ['keydown', { key: 'Enter' }],
      ['keydown', { key: 'ArrowDown' }],
      ['keydown', { key: ' ' }],
      ['keydown', { key: 'x' }],
      ['keydown', { key: 'Escape' }],
      ['keyup', { key: 'Escape' }],
    ],
  );
  // Failed before: only `any` was heard, as a listener with a filter was left out of the copy.
  assert.equal(heard, 'any enter any down any space any any out');
});

test('a filter that names held keys runs only while those, and no others, are held', async (t) => {
  if (session === undefined) return t.skip(NO_BROWSER);
  const heard = await heardOf(
    session,
    `(keydown.tab)="_say('tab')" (keydown.shift.tab)="_say('back')" (keydown.control.a)="_say('all')" (keydown.shift)="_say('shift')" (keydown.code.keyb)="_say('b')"`,
    [
      ['keydown', { key: 'Shift', shiftKey: true }],
      ['keydown', { key: 'Tab', shiftKey: true }],
      ['keydown', { key: 'Tab' }],
      ['keydown', { key: 'a' }],
      ['keydown', { key: 'a', ctrlKey: true }],
      ['keydown', { key: 'a', ctrlKey: true, altKey: true }],
      ['keydown', { key: 'n', code: 'KeyB' }],
    ],
  );
  // Failed before: nothing was heard.
  assert.equal(heard, 'shift back tab all b');
});
