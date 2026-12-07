// What the copy of a table that draws rows of cells from definitions holds: its rows written out as
// the run's table draws them, each kind in the slot of the outlet its definition is drawn in. The
// row drawn for each item stands once for each of the three items, its cell holding the item; the
// others stand once, their cell holding its label; the row drawn only when the list is empty stands
// nowhere, as the list is never empty. In a table element each row and cell takes the tag a table
// keeps. The copy and the original draw each kind of row only where its outlet stands, and the cell
// a row drawn for each item holds holds what the first such cell of the run holds.

import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import type { CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import { describeIr } from '../../../../src/compile/index.ts';
import { componentOf, irOf, noValues } from '../../fixtures/ir.ts';
import { TABLE_PACKAGE } from '../../fixtures/ir-rows.ts';
import { drawCopy, sameMarkup, stopDrawing } from '../../helpers/parity.ts';

after(stopDrawing);

const COMPILED = describeIr(irOf(TABLE_PACKAGE), noValues);

/** The example of `name` titled `title`, as the back end writes it from the package. */
function exampleOf(name: string, title: string): CompiledExample {
  const found = componentOf(COMPILED, name).examples.find((example) => example.title === title);
  assert.ok(found, `${name} has an example titled ${title}`);
  return found;
}

const AT = [1, 2, 3];

test('the copy of a table holds its rows written out, each kind in the slot of the outlet it is drawn in', () => {
  const table = exampleOf('Table', 'At rest');
  const header = '<HeaderRow><HeaderCell>Header cell</HeaderCell></HeaderRow>';
  const rows = AT.map((at) => `<Row><Cell>Cell ${at}</Cell></Row>`).join('');
  const footer = '<FooterRow><FooterCell>Footer cell</FooterCell></FooterRow>';
  assert.equal(
    table.code,
    `<Table headerRowOutlet={${header}} rowOutlet={<>${rows}</>} footerRowOutlet={${footer}} />`,
  );
  // The table, then each part its rows name, once each, as they first stand.
  assert.deepEqual(table.imports, [
    'Table',
    'HeaderRow',
    'HeaderCell',
    'Row',
    'Cell',
    'FooterRow',
    'FooterCell',
  ]);
});

test('in a table element each row and cell of the copy takes the tag a table keeps', () => {
  const table = exampleOf('Table', 'tag: table');
  const header = '<HeaderRow tag="tr"><HeaderCell tag="th">Header cell</HeaderCell></HeaderRow>';
  const rows = AT.map((at) => `<Row tag="tr"><Cell tag="td">Cell ${at}</Cell></Row>`).join('');
  const footer = '<FooterRow tag="tr"><FooterCell tag="td">Footer cell</FooterCell></FooterRow>';
  assert.equal(
    table.code,
    `<Table tag="table" headerRowOutlet={${header}} rowOutlet={<>${rows}</>} footerRowOutlet={${footer}} />`,
  );
  // A row's cell stands in the row as it is: a row holds no part around a cell.
  const original = table.original ?? '';
  assert.match(original, /<tr [^>]*><th [^>]*>Header cell<\/th><\/tr>/);
  assert.doesNotMatch(original, /<td><t[dh]\b/);
});

test('the copy and the original draw each kind of row only where its outlet stands', async () => {
  const table = exampleOf('Table', 'At rest');
  const row = (tag: string, cell: string, text: string): string =>
    `<${tag} class="${tag}" role="row"><${cell} class="${cell}">${text}</${cell}></${tag}>`;
  const expected = [
    '<wd-table class="wd-table">',
    `<div class="wd-table__head">${row('wd-header-row', 'wd-header-cell', 'Header cell')}</div>`,
    `<div class="wd-table__body">${AT.map((at) => row('wd-row', 'wd-cell', `Cell ${at}`)).join('')}</div>`,
    `<div class="wd-table__foot">${row('wd-footer-row', 'wd-footer-cell', 'Footer cell')}</div>`,
    '</wd-table>',
  ].join('');
  const copy = await drawCopy(COMPILED, 'Table', table);
  assert.ok(sameMarkup(copy, expected), `copy:     ${copy}\nexpected: ${expected}`);
  const original = table.original ?? '';
  assert.ok(sameMarkup(original, expected), `original: ${original}\nexpected: ${expected}`);
});

test('the cell a row drawn for each item holds holds what the first such cell of the run holds', () => {
  const cell = exampleOf('Cell', 'At rest');
  assert.equal(cell.code, '<Cell>Cell 1</Cell>');
  assert.equal(cell.mount.imports[0]?.name, 'Cell');
});
