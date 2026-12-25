// A name of a view that stands for the instance of a part (`#panel="wdSheet"`), read by what is
// written before that part: a part's input, and an input of a directive on an element. Each asks for
// it as it starts, so a value that comes later is of no use. In a real page: needs Chrome, Edge or
// Chromium and skips when none starts. The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { pressed } from '../../helpers/pressed.ts';

const PICKER = describeIr(
  irOfPackage(
    packageOf(
      'wd-picker',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, inject, signal } from '@tiny/core';",
        declaration(
          'class TinySheet',
          'Component',
          [
            ...drawn('wd-sheet', '<p [attr.data-open]="open()" [attr.data-by]="by()"></p>'),
            'exportAs: ["wdSheet"]',
          ],
          [
            "by = signal('none');",
            '_open = false;',
            'open() {',
            '  return this._open;',
            '}',
            'show() {',
            '  this._open = true;',
            '}',
          ],
        ),
        // It opens only a sheet it was given by the time its view stood.
        declaration(
          'class TinyOpens',
          'Directive',
          [
            'selector: "[wdOpens]"',
            'inputs: { sheet: ["wdOpens", "sheet"] }',
            'host: { listeners: { click: "press()" }, properties: { "attr.data-ready": "_ready" } }',
          ],
          [
            'sheet;',
            '_ready = false;',
            'ngAfterViewInit() {',
            '  this._ready = !!this.sheet;',
            '}',
            'press() {',
            '  if (!this._ready) return;',
            '  this.sheet.show();',
            "  this.sheet.by?.set('press');",
            '}',
          ],
        ),
        declaration(
          'class TinyOpener',
          'Component',
          [
            ...drawn('wd-opener', '<button [wdOpens]="sheet">{{ label() }}</button>'),
            'inputs: { sheet: "sheet" }',
          ],
          // The class makes its first value, so the view hands on what the class holds.
          ['sheet = Object(null);', "_label = 'Open';", 'label() {', '  return this._label;', '}'],
        ),
        declaration(
          'class TinyPicker',
          'Component',
          drawn(
            'wd-picker',
            '<i [wdOpens]="panel">{{ title() }}</i><wd-opener [sheet]="panel"></wd-opener><wd-sheet #panel="wdSheet"></wd-sheet>',
          ),
          ["_title = 'Pick';", 'title() {', '  return this._title;', '}'],
        ),
        // Its class takes its element off the page, as one does that shows its content in a layer.
        declaration(
          'class TinyTray',
          'Component',
          [...drawn('wd-tray', '<p [attr.data-open]="open()"></p>'), 'exportAs: ["wdTray"]'],
          [
            '_open = false;',
            '_host = inject(ElementRef).nativeElement;',
            'open() {',
            '  return this._open;',
            '}',
            'show() {',
            '  this._open = true;',
            '}',
            'ngAfterContentInit() {',
            '  this._host.parentNode.removeChild(this._host);',
            '}',
          ],
        ),
        // Its tray leaves after forty drawings, so that a page that draws without end answers the test.
        declaration(
          'class TinyServer',
          'Component',
          drawn(
            'wd-server',
            '<i [wdOpens]="tray">{{ title() }}</i>@if (_drawn < 40) {<wd-tray #tray="wdTray"></wd-tray>}',
          ),
          [
            '_drawn = 0;',
            'title() {',
            '  this._drawn++;',
            "  return this._drawn < 40 ? 'Serve' : 'Endless';",
            '}',
          ],
        ),
      ],
      ['TinySheet', 'TinyOpens', 'TinyOpener', 'TinyPicker', 'TinyTray', 'TinyServer'],
    ),
  ),
  noValues,
);

for (const [what, press] of [
  ['a part', 'wd-opener button'],
  ['a directive on an element', 'i'],
] as const)
  test(`${what} written before the part it names is given that part's instance as it starts`, async (t) => {
    const rest = await pressed(t, PICKER, 'TinyPicker', '<TinyPicker />', []);
    if (rest === undefined) return;
    assert.match(rest, /<i[^>]*>Pick<\/i><wd-opener[^>]*><button[^>]*>Open<\/button>/, rest);
    assert.doesNotMatch(rest, /data-open="true"/, rest);
    const open = (await pressed(t, PICKER, 'TinyPicker', '<TinyPicker />', [press])) ?? '';
    // Failed while the name of a component's instance was undefined: a press opened nothing.
    assert.match(open, /<p [^>]*data-open="true"/, open);
    // Failed while a part's instance handed on by a class gave its signals without their setters.
    assert.match(open, /<p [^>]*data-by="press"/, open);
  });

test('a part its class took off the page is the one its name found at the drawing before, so the drawings end', async (t) => {
  const shown = await pressed(t, PICKER, 'TinyServer', '<TinyServer />', ['i']);
  if (shown === undefined) return;
  // Failed while the part was lost as React let its element go in each drawing, and found anew after.
  assert.match(shown, /<i[^>]*>Serve<\/i>/, shown);
});

test('a directive that starts as its class takes the part it is given off the page is given it all the same', async (t) => {
  const shown = await pressed(t, PICKER, 'TinyServer', '<TinyServer />', ['i']);
  if (shown === undefined) return;
  // Failed while the part stood nowhere between the page and its own place: a menu never opened.
  assert.match(shown, /<i[^>]*data-ready="true"/, shown);
});
