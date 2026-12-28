// The list a view query of a carried class holds of the parts its own view draws: it announces each
// part drawn later and each one gone, holds none that is gone, and gives one by its place. The
// live tests need Chrome, Edge or Chromium; they skip when none starts. The package, the classes and
// their names are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { pressed } from '../../../helpers/pressed.ts';

/** Picks that note how many parts their list holds, and the second, at the start and each time the list says it changed. */
const PICKS = describeIr(
  irOfPackage(
    packageOf(
      'wd-picks',
      [
        "import * as i0 from '@tiny/core';",
        declaration(
          'class TinyPick',
          'Component',
          [...drawn('wd-pick', '<b [attr.data-name]="name"></b>'), 'inputs: { name: "name" }'],
          ['name;'],
        ),
        declaration(
          'class TinyPicks',
          'Component',
          [
            ...drawn(
              'wd-picks',
              [
                '<button class="wd-more" (click)="more()"></button>',
                '<button class="wd-less" (click)="less()"></button>',
                '@for (name of names; track name) { <wd-pick [name]="name"></wd-pick> }',
                '<i [attr.data-count]="count" [attr.data-second]="second"></i>',
              ].join(''),
            ),
            'viewQueries: [{ propertyName: "picks", predicate: TinyPick, descendants: true }]',
          ],
          [
            "names = ['Ada'];",
            'picks;',
            'count = 0;',
            "second = '';",
            'ngAfterViewInit() {',
            '  this.note();',
            '  this.picks.changes.subscribe(() => this.note());',
            '}',
            'note() {',
            '  this.count = this.picks.length;',
            "  this.second = this.picks.get(1)?.name ?? 'none';",
            '}',
            'more() {',
            "  this.names = ['Ada', 'Jan'];",
            '}',
            'less() {',
            "  this.names = ['Ada'];",
            '}',
          ],
        ),
      ],
      ['TinyPick', 'TinyPicks'],
    ),
  ),
  noValues,
);

test('a view list announces a part drawn later, and gives it by its place', async (t) => {
  const picks = await pressed(t, PICKS, 'TinyPicks', '<TinyPicks />', ['.wd-more']);
  if (picks === undefined) return;
  // Failed before: the list took the part and told no one, and had no `get`.
  assert.match(picks, /<i [^>]*data-count="2"/, picks);
  assert.match(picks, /<i [^>]*data-second="Jan"/, picks);
});

test('a view list drops a part that has left, and announces that', async (t) => {
  const picks = await pressed(t, PICKS, 'TinyPicks', '<TinyPicks />', ['.wd-more', '.wd-less']);
  if (picks === undefined) return;
  // Failed before: the list kept the part that had left.
  assert.match(picks, /<i [^>]*data-count="1"/, picks);
  assert.match(picks, /<i [^>]*data-second="none"/, picks);
});
