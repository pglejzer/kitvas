// A component whose view holds its content in a template of its own and hands that template to a
// part it draws, which hands it on to a table: its content is drawn in that table. Its own text, and
// a cell that stands in it, stand in the table parts HTML keeps them in, in the run and in the copy
// alike. The components are invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { IrComponent, IrExpr, IrNode } from '../../../../src/compile/domain/ir.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import {
  CHILDREN,
  component,
  componentOf,
  input,
  irOf,
  noValues,
  prop,
  property,
  slot,
} from '../../fixtures/ir.ts';

/** The node that draws the component `name` in a view, its input `body` given `value`. */
const drawing = (name: string, tag: string, value: IrExpr): IrNode => ({
  kind: 'component',
  name,
  tag,
  attributes: {},
  bound: [property('body', value)],
  listeners: [],
  children: [],
});

/** A table that draws the template it is given, and a frame that hands it the one it is given. */
const SHEET = component('Sheet', {
  selector: 'table[wdSheet]',
  host: { tags: ['table'], classes: ['wd-sheet'] },
  props: [input('body', 'unknown')],
  template: [{ kind: 'outlet', expr: prop('body') }],
});
const FRAME = component('Frame', {
  selector: 'wd-frame',
  host: { tags: ['wd-frame'], classes: ['wd-frame'] },
  props: [input('body', 'unknown')],
  template: [drawing('Sheet', 'table', prop('body'))],
});

/** The ledger that hands the frame its content, and a cell that stands in the ledger. */
const LEDGER = component('Ledger', {
  selector: 'wd-ledger',
  host: { tags: ['wd-ledger'], classes: ['wd-ledger'] },
  slots: CHILDREN,
  template: [
    drawing('Frame', 'wd-frame', { kind: 'read', from: 'template', name: '_body' }),
    { kind: 'fragment', name: '_body', children: [slot()] },
  ],
});
const CELL = ((): IrComponent => {
  const made = component('Cell', {
    selector: 'td[wdCell]',
    host: { tags: ['td'], classes: ['wd-cell'] },
    slots: CHILDREN,
    template: [slot()],
  });
  return { ...made, stand: { ...made.stand, inside: 'Ledger' } };
})();

/** The cell as the run drew it in the ledger, held whole. */
const inLedger = (name: string, index: number): Drawn | undefined =>
  name === 'Cell' && index === 0
    ? { html: '<wd-ledger><table></table></wd-ledger>', values: {}, whole: true }
    : undefined;

const atRestOf = (name: string) => {
  const described = describeIr(irOf([SHEET, FRAME, LEDGER, CELL]), noValues, inLedger);
  const found = componentOf(described, name).examples[0];
  assert.ok(found, `${name} has an example at rest`);
  return found;
};

test('the text of a component whose content a part of it draws in a table stands in a cell there', () => {
  // Failed while the text stood in the table itself: a page moves it out before the table.
  const text = '<tbody><tr><td>Ledger</td></tr></tbody>';
  assert.equal(atRestOf('Ledger').code, `<Ledger>${text}</Ledger>`);
  assert.equal(
    atRestOf('Ledger').mount.markup,
    `<wd-ledger data-kv-scope="Ledger">${text}</wd-ledger>`,
  );
});

test('a cell that stands in such a component stands in a row of a body there', () => {
  // Failed while the cell stood in the table itself, where no page keeps one.
  const cell = atRestOf('Cell');
  assert.equal(cell.code, '<Ledger><tbody><tr><Cell>Cell</Cell></tr></tbody></Ledger>');
  assert.equal(
    cell.mount.markup,
    '<wd-ledger><tbody><tr><td wdCell data-kv-scope="Cell">Cell</td></tr></tbody></wd-ledger>',
  );
});
