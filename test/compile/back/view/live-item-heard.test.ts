// A listener of a view that calls a function an item of a list holds, which its class made: what
// that function sets on the class is drawn, as the framework checks a view after each of its
// listeners. Needs Chrome, Edge or Chromium and skips when none starts. The package, the class and
// their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../src/compile/index.ts';
import { noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { pressed } from '../../helpers/pressed.ts';

const compiled = describeIr(
  irOfPackage(
    packageOf(
      'wd-days',
      [
        "import * as i0 from '@tiny/core';",
        declaration(
          'class TinyDays',
          'Component',
          drawn(
            'wd-days',
            '@for (day of days; track day) {<i class="wd-day" (click)="day.pick()">{{ day.text }}</i>}',
          ),
          [
            'days = [];',
            'ngOnInit() {',
            '  this._fill(1);',
            '}',
            '_fill(from) {',
            '  this.days = [from, from + 1].map((at) => ({',
            '    text: `Day ${at}`,',
            '    pick: () => this._fill(at + 10)',
            '  }));',
            '}',
          ],
        ),
      ],
      ['TinyDays'],
    ),
  ),
  noValues,
);

// Failed while only a member of the class called by the view drew the copies again.
test('a day that turns the page by its own function shows the new days', async (t) => {
  const html = await pressed(t, compiled, 'TinyDays', '<TinyDays />', ['.wd-day']);
  if (html === undefined) return;
  assert.match(html, />Day 11<.*>Day 12</s, html);
});
