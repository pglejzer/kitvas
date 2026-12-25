// A part that takes a value only its holder hands on is tried in the holder's function, then with the
// levels its element needs inside that function. Every name is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DescribedComponent } from '../../../../../src/compile/domain/described.ts';
import {
  type Draw,
  drawing,
  ex,
  NO_MARKS,
  THREW,
  triedOf,
  unit,
} from '../../../fixtures/react-trial.ts';

/** A part with no example of its own, given `value` in the children function of `holder`. */
const given = (name: string, holder: string, value: string, words: string): DescribedComponent =>
  unit(name, {
    example: null,
    alone: null,
    opening: null,
    bare: null,
    handed: {
      holder: {
        name: holder,
        opening: `<${holder}>{({ ${value} }) => `,
        closing: `}</${holder}>`,
        imports: [holder],
      },
      part: ex(`<${name} ${value}={${value}}>${words}</${name}>`, [name]),
    },
  });

/** Each component draws the tag of `tags`; `cell` is clean only right in a row. */
const drawnAs =
  (tags: Record<string, string>, cell: string, row: string): Draw =>
  (name, { example }) =>
    drawing({
      shown: true,
      clean: name !== cell || example.code.includes(`<${row}><${cell} `),
      tags: name in tags ? { [name]: tags[name] ?? '' } : NO_MARKS,
    });

test('the part stands in the function of its holder, then in the rows its element needs there', () => {
  const kit = [
    unit('Month'),
    unit('MonthGrid'),
    unit('MonthRow'),
    given('MonthCell', 'Month', 'day', 'Month cell'),
  ];
  const tags = { Month: 'div', MonthGrid: 'table', MonthRow: 'tr', MonthCell: 'td' };
  const tried = triedOf(kit, drawnAs(tags, 'MonthCell', 'MonthRow'), 'MonthCell');
  assert.deepEqual(tried, [
    {
      example: ex('<Month>{({ day }) => <MonthCell day={day}>Month cell</MonthCell>}</Month>', [
        'Month',
        'MonthCell',
      ]),
      chain: ['Month'],
    },
    {
      example: ex(
        '<Month>{({ day }) => <MonthGrid><tbody><MonthRow><MonthCell day={day}>Month cell</MonthCell></MonthRow></tbody></MonthGrid>}</Month>',
        ['Month', 'MonthGrid', 'MonthRow', 'MonthCell'],
      ),
      chain: ['Month', 'MonthGrid', 'MonthRow'],
    },
  ]);
});

test('a holder that is the table itself stands in the chain it drew in, and the levels start from it', () => {
  const kit = [
    unit('Sheet'),
    unit('SheetGrid'),
    unit('SheetRow'),
    given('SheetCell', 'SheetGrid', 'entry', 'Sheet cell'),
  ];
  const tags = { Sheet: 'div', SheetGrid: 'table', SheetRow: 'tr', SheetCell: 'td' };
  const draw = drawnAs(tags, 'SheetCell', 'SheetRow');
  const tried = triedOf(
    kit,
    (name, variant) =>
      name === 'SheetGrid' && !variant.example.code.startsWith('<Sheet>')
        ? THREW
        : draw(name, variant),
    'SheetCell',
  );
  assert.deepEqual(
    tried.map((one) => one.example.code),
    [
      '<Sheet><SheetGrid>{({ entry }) => <SheetCell entry={entry}>Sheet cell</SheetCell>}</SheetGrid></Sheet>',
      '<Sheet><SheetGrid>{({ entry }) => <tbody><SheetRow><SheetCell entry={entry}>Sheet cell</SheetCell></SheetRow></tbody>}</SheetGrid></Sheet>',
    ],
  );
});
