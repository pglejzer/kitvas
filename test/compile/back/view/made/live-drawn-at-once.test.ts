// What the parts of a view ask to run after every drawing, in the copy, in a real page, once their
// parent's class drew its view at once: it asks for no drawing of its own, so the drawings end.
// Needs Chrome, Edge or Chromium and skips when none starts. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

const BOARD = describeIr(
  irOfPackage(
    packageOf(
      'wd-board',
      [
        "import * as i0 from '@tiny/core';",
        "import { ChangeDetectorRef, ElementRef, afterEveryRender, afterNextRender, inject } from '@tiny/core';",
        // After eighty drawings it says so and stops, so that a page that draws without end answers.
        declaration('class TinyStamp', 'Component', drawn('wd-stamp', '<b>{{ word() }}</b>'), [
          '_host = inject(ElementRef).nativeElement;',
          '_runs = 0;',
          'constructor() {',
          '  const asked = afterEveryRender(() => {',
          '    this._runs += 1;',
          '    if (this._runs < 80) return;',
          "    this._host.setAttribute('data-endless', '');",
          '    asked.destroy();',
          '  });',
          '}',
          'word() {',
          "  const word = 'Seen';",
          '  return word;',
          '}',
        ]),
        declaration(
          'class TinyBoard',
          'Component',
          drawn(
            'wd-board',
            '<button (click)="press()">Go</button><wd-stamp></wd-stamp><wd-stamp></wd-stamp>',
          ),
          [
            '_check = inject(ChangeDetectorRef);',
            '_host = inject(ElementRef).nativeElement;',
            'press() {',
            '  this._check.detectChanges();',
            "  afterNextRender(() => this._host.setAttribute('data-one', ''));",
            "  afterNextRender(() => this._host.setAttribute('data-two', ''));",
            '}',
          ],
        ),
      ],
      ['TinyStamp', 'TinyBoard'],
    ),
  ),
  noValues,
);

test('what parts ask to run after every drawing makes no drawing once their parent drew at once', async (t) => {
  const page = await pressed(t, BOARD, 'TinyBoard', '<TinyBoard />', ['button']);
  if (page === undefined) return;
  assert.match(page, /<wd-board[^>]*data-one=""[^>]*data-two=""/, page);
  // Failed while a drawing was still marked as just made while the next one was on: each stamp asked
  // for one more, and the page hung.
  assert.doesNotMatch(page, /data-endless/, page);
});
