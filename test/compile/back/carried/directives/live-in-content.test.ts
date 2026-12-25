// A directive on an element a view puts in the content of a part, in a real page: it finds that part
// and what the part's own providers give before what the component whose view draws it gives, as the
// framework's injector goes up from where the element is written. Needs Chrome, Edge or Chromium;
// skips when none starts. The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const SHELF = describeIr(
  irOfPackage(
    packageOf(
      'wd-shelf',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, inject, InjectionToken } from '@tiny/core';",
        "const PLACE = new InjectionToken('place');",
        declaration(
          'class TinyNote',
          'Directive',
          ['selector: "[wdNote]"'],
          [
            '_element = inject(ElementRef);',
            'place = inject(PLACE, { optional: true });',
            'box = inject(TinyBox, { optional: true });',
            'ngOnInit() {',
            "  this._element.nativeElement.setAttribute('data-note', this.place + ' ' + this.box?.label);",
            '}',
          ],
        ),
        declaration(
          'class TinyBox',
          'Component',
          [
            ...drawn('wd-box', '<div class="wd-box__in"><ng-content></ng-content></div>'),
            'providers: [{ provide: PLACE, useValue: "box" }]',
          ],
          ["label = 'lid';"],
        ),
        declaration(
          'class TinyShelf',
          'Component',
          [
            ...drawn(
              'wd-shelf',
              '<i wdNote></i><wd-box><b wdNote></b>@if (more()) {<p><u wdNote></u></p>}</wd-box><button (click)="add()">Add</button>',
            ),
            'providers: [{ provide: PLACE, useValue: "shelf" }]',
          ],
          [
            '_more = false;',
            'more() {',
            '  return this._more;',
            '}',
            'add() {',
            '  this._more = true;',
            '}',
          ],
        ),
      ],
      ['TinyNote', 'TinyBox', 'TinyShelf'],
    ),
  ),
  noValues,
);

test('a directive in the content of a part asks that part first, from its first drawing and when it comes later', async (t) => {
  const shelf = await pressed(t, SHELF, 'TinyShelf', '<TinyShelf />', ['button']);
  if (shelf === undefined) return;
  // Failed while it asked only the component whose view draws it: a menu in a list of choices took
  // the look of one that stands alone.
  assert.match(shelf, /<b [^>]*data-note="box lid"/, shelf);
  assert.match(shelf, /<u [^>]*data-note="box lid"/, shelf);
  // One beside the part stands in the component alone.
  assert.match(shelf, /<i [^>]*data-note="shelf undefined"/, shelf);
});
