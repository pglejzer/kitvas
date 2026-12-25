// What a view binds on a part's tag, in a real page: an input a directive on that tag declares is
// given to the directive, and to the part too where the part declares it. Needs Chrome, Edge or
// Chromium; skips when none starts. The package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const WALL = describeIr(
  irOfPackage(
    packageOf(
      'wd-wall',
      [
        "import * as i0 from '@tiny/core';",
        "import { ElementRef, inject } from '@tiny/core';",
        declaration(
          'class TinyHint',
          'Directive',
          [
            'selector: "[wdHint]"',
            'inputs: { text: ["wdHintText", "text"], size: "size" }',
            'usesOnChanges: true',
          ],
          [
            'text;',
            'size;',
            '_element = inject(ElementRef);',
            'ngOnChanges() {',
            "  this._element.nativeElement.setAttribute('data-hint', this.text + ' ' + this.size);",
            '}',
          ],
        ),
        declaration(
          'class TinyTile',
          'Component',
          [...drawn('wd-tile', '<b [attr.data-size]="size"></b>'), 'inputs: { size: "size" }'],
          ['size = 1;'],
        ),
        declaration(
          'class TinyWall',
          'Component',
          drawn(
            'wd-wall',
            '<wd-tile wdHint [wdHintText]="text()" [size]="size()"></wd-tile><button (click)="grow()">Grow</button>',
          ),
          [
            '_size = 3;',
            'text() {',
            "  return 'Milk';",
            '}',
            'size() {',
            '  return this._size;',
            '}',
            'grow() {',
            '  this._size += 1;',
            '}',
          ],
        ),
      ],
      ['TinyHint', 'TinyTile', 'TinyWall'],
    ),
  ),
  noValues,
);

test("a directive on a part's tag is given each input it declares, at each change, and the part its own", async (t) => {
  const wall = await pressed(t, WALL, 'TinyWall', '<TinyWall />', []);
  if (wall === undefined) return;
  // Failed while the part alone was given what the view binds: the directive was told nothing.
  assert.match(wall, /<wd-tile [^>]*data-hint="Milk 3"/, wall);
  assert.match(wall, /<b [^>]*data-size="3"/, wall);
  const grown = (await pressed(t, WALL, 'TinyWall', '<TinyWall />', ['button'])) ?? '';
  assert.match(grown, /<wd-tile [^>]*data-hint="Milk 4"/, grown);
  assert.match(grown, /<b [^>]*data-size="4"/, grown);
});
