// A member the class holds nothing in, which the package's run saw holding a value, was set by code
// outside the class (the one that opens it, a parent, a service), which the copy does not run: the
// copy reads the value the run measured, and so do the inputs it binds from it. The package, the
// classes and their names are invented.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { SCOPE_MARK } from '../../../../src/compile/domain/back/original.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../helpers/inline-package.ts';
import { drawCopy, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

/** A sheet whose owner is set by the one that opens it; it draws the owner's label and mode. */
const IR = irOfPackage(
  packageOf(
    'wd-sheet',
    [
      "import { ElementRef, inject } from '@tiny/core';",
      "import * as i0 from '@tiny/core';",
      declaration(
        'class TinySheet',
        'Component',
        drawn(
          'wd-sheet',
          '<span class="wd-sheet-label">{{ owner.label }}</span><i class="wd-sheet-mode" [attr.data-mode]="owner.mode"></i>',
        ),
        [
          'owner;',
          '_host = inject(ElementRef);',
          'ngOnInit() {',
          '  this._watched = this.owner.label;',
          '}',
        ],
      ),
      // The opener writes itself on the sheet it opens, so the copy reads the owner from the class.
      declaration(
        'class TinySheetOpener',
        'Directive',
        ['selector: "[wd-sheet-opener]"'],
        [
          'label = "From the opener";',
          'mode = "month";',
          'open(sheet) {',
          '  sheet.owner = this;',
          '}',
        ],
      ),
    ],
    ['TinySheet'],
  ),
);

async function sheet(compiled: ReturnType<typeof describeIr>): Promise<string> {
  const [first] = componentOf(compiled, 'TinySheet').examples;
  assert.ok(first, 'TinySheet has an example');
  return drawCopy(compiled, 'TinySheet', { ...first, code: '<TinySheet />' });
}

test('a member the class holds nothing in is drawn as the run measured it, where the run saw it set', async () => {
  const measured = describeIr(IR, noValues, (name) =>
    name === 'TinySheet'
      ? {
          html: `<wd-sheet ${SCOPE_MARK}="TinySheet"><span class="wd-sheet-label">From the opener</span><i class="wd-sheet-mode" data-mode="month"></i></wd-sheet>\n`,
          values: { owner: { label: 'From the opener', mode: 'month' } },
        }
      : undefined,
  );
  const drawnSheet = await sheet(measured);
  assert.match(drawnSheet, /<span class="wd-sheet-label">From the opener<\/span>/, drawnSheet);
  assert.match(drawnSheet, /data-mode="month"/, drawnSheet);
});

/** A badge whose count, a plain number, its parent writes; it draws the count. */
const BADGE = irOfPackage(
  packageOf(
    'wd-badge',
    [
      "import * as i0 from '@tiny/core';",
      declaration(
        'class TinyBadge',
        'Component',
        drawn('wd-badge', '<b class="wd-badge-count">{{ count }}</b>'),
        ['count;', 'ngOnInit() {', '  this._first = this.count;', '}'],
      ),
      // The parent writes the count on the badge it holds.
      declaration('class TinyShelf', 'Component', drawn('wd-shelf', '<wd-badge></wd-badge>'), [
        'items = [1, 2, 3];',
        'refresh(badge) {',
        '  badge.count = this.items.length;',
        '}',
      ]),
    ],
    ['TinyBadge', 'TinyShelf'],
  ),
);

test('a plain value a parent writes on a member the class holds nothing in is drawn as the run measured it', async () => {
  const measured = describeIr(BADGE, noValues, (name) =>
    name === 'TinyBadge'
      ? {
          html: `<wd-badge ${SCOPE_MARK}="TinyBadge"><b class="wd-badge-count">3</b></wd-badge>\n`,
          values: { count: 3 },
        }
      : undefined,
  );
  const [first] = componentOf(measured, 'TinyBadge').examples;
  assert.ok(first, 'TinyBadge has an example');
  const badge = await drawCopy(measured, 'TinyBadge', { ...first, code: '<TinyBadge />' });
  assert.match(badge, /<b class="wd-badge-count">3<\/b>/, badge);
});
