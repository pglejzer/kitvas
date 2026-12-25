// A view that reads, through its class, the state of the part it stands in, which the class asks for
// as one that may be missing: the copy reads it from that part at each drawing, not as the nothing
// it is where the class stands alone. Needs Chrome, Edge or Chromium and skips when none starts. The
// package, the classes and their names are invented.

import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { noValues } from '../../../fixtures/ir.ts';
import { declaration, drawn, irOfPackage, packageOf } from '../../../helpers/inline-package.ts';
import { type Press, pressed } from '../../../helpers/pressed.ts';

/** An order, a directive that knows which column it goes by, and a column's head that sets it. */
const compiled = describeIr(
  irOfPackage(
    packageOf(
      'wd-order',
      [
        "import * as i0 from '@tiny/core';",
        "import { inject } from '@tiny/core';",
        declaration(
          'class TinyOrder',
          'Directive',
          ['selector: "[wdOrder]"'],
          [
            "way = '';",
            'dense = true;',
            'by;',
            'order(id) {',
            "  this.way = this.by === id && this.way === 'up' ? 'down' : 'up';",
            '  this.by = id;',
            '}',
          ],
        ),
        declaration(
          'class TinyHead',
          'Component',
          [
            ...drawn(
              'wd-head',
              '<b [class.wd-head__name--up]="isUp()"><ng-content></ng-content></b>@if (_order && _order.by === id) {<i class="wd-head__mark">{{ !_order ? "none" : _order.way }}</i>}',
            ),
            'inputs: { id: "id" }',
            'host: { listeners: { click: "press()" }, properties: { "attr.data-way": "way()", "attr.data-dense": "_dense" } }',
          ],
          [
            'id;',
            '_order = inject(TinyOrder, { optional: true });',
            '_dense;',
            'constructor() {',
            '  const order = inject(TinyOrder, { optional: true });',
            '  this._dense = order?.dense ?? false;',
            '}',
            'press() {',
            '  this._order.order(this.id);',
            '}',
            'isUp() {',
            "  return this._order.by == this.id && this._order.way === 'up';",
            '}',
            'way() {',
            "  return this.isUp() ? 'up' : 'none';",
            '}',
          ],
        ),
      ],
      ['TinyOrder', 'TinyHead'],
    ),
  ),
  noValues,
);

const PAGE = {
  ...compiled,
  files: [
    ...compiled.files,
    {
      path: 'components/OrderPage.tsx',
      text: [
        "import { TinyHead } from './TinyHead';",
        "import { TinyOrder } from './TinyOrder';",
        'export const OrderPage = () => (',
        '  <TinyOrder><TinyHead id="a">A</TinyHead><TinyHead id="b">B</TinyHead></TinyOrder>',
        ');',
      ].join('\n'),
    },
  ],
};

const page = (t: TestContext, presses: Press[]) =>
  pressed(t, PAGE, 'OrderPage', '<OrderPage />', presses);

test('a view follows the state of the part around it, which its class asks for as optional', async (t) => {
  const rest = await page(t, []);
  if (rest === undefined) return;
  assert.doesNotMatch(rest, /wd-head__mark|data-way="up"/, rest);
  // What its constructor took from that part, not the default it falls back on without one.
  assert.equal(rest.split('data-dense="true"').length, 3, rest);
  // Failed while the state was worked out once, as that of no part around it.
  const up = (await page(t, ['wd-head'])) ?? '';
  assert.match(up, /<wd-head [^>]*data-way="up"[^>]*><b class="wd-head__name--up">A<\/b>/, up);
  assert.match(up, /<i class="wd-head__mark">up<\/i>/, up);
  assert.match(up, /<wd-head [^>]*data-way="none"[^>]*><b class="">B<\/b><\/wd-head>/, up);
  const down = (await page(t, ['wd-head', 'wd-head'])) ?? '';
  assert.match(down, /<i class="wd-head__mark">down<\/i>/, down);
});
