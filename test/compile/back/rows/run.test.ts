// Where the run stands a table that draws rows of cells from the definitions its content holds,
// and each part of it, in the source's own markup. The table is fed three items and holds the
// column, holding each cell's definition with its cell, then each row's definition on its template
// holding its row, given the names of the columns. The row drawn for each item hands it the item,
// which its cell holds; the others hold their cell's label. In a table element each row and cell
// takes the tag a table keeps. A cell, a cell's definition and a row's definition stand in that
// table in place of their own, and the row drawn only when the list is empty stands in it given
// none.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type CompiledMount, mountOf } from '../../../../src/compile/domain/back/mount.ts';
import type { IrComponent } from '../../../../src/compile/domain/ir.ts';
import { TABLE_PACKAGE } from '../../fixtures/ir-rows.ts';

const ALL = new Map(TABLE_PACKAGE.map((one): [string, IrComponent] => [one.name, one]));

/** The mount of the component `name` with the tag `tag`, holding `text`. */
function mounted(name: string, tag: string | null, text: string): CompiledMount {
  const one = ALL.get(name);
  assert.ok(one, `${name} is in the package`);
  return mountOf(one, { tag, values: {}, text }, ALL);
}

const names = (mount: CompiledMount): string[] => mount.imports.map((one) => one.name);

/** The table's items: the label of the cell a row drawn for each item holds, numbered. */
const FED = `[rows]="['Cell 1', 'Cell 2', 'Cell 3']"`;
/** The names of the columns: the one column, named by its label. */
const COLUMNS = `"['Column def']"`;

/** Each cell's definition on its template, holding its cell, or `own` in its place. */
const headerCell = (own = '<wd-header-cell>Header cell</wd-header-cell>'): string =>
  `<ng-template wdHeaderCellDef>${own}</ng-template>`;
const dataCell = (own = '<wd-cell>{{ kvItem }}</wd-cell>'): string =>
  `<ng-template wdCellDef let-kvItem>${own}</ng-template>`;
const footerCell = (own = '<wd-footer-cell>Footer cell</wd-footer-cell>'): string =>
  `<ng-template wdFooterCellDef>${own}</ng-template>`;
const column = (cells = `${headerCell()}${dataCell()}${footerCell()}`): string =>
  `<div wdColumnDef="Column def">${cells}</div>`;

/** Each row's definition on its template, holding its row. */
const HEADER_ROW = `<ng-template [wdHeaderRowDef]=${COLUMNS}><wd-header-row></wd-header-row></ng-template>`;
const ROW = `<ng-template wdRowDef let-kvItem [wdRowDefColumns]=${COLUMNS}><wd-row></wd-row></ng-template>`;
const NO_DATA_ROW = '<ng-template wdNoDataRow><div>No data row</div></ng-template>';
const FOOTER_ROW = `<ng-template [wdFooterRowDef]=${COLUMNS}><wd-footer-row></wd-footer-row></ng-template>`;
const ROWS = `${HEADER_ROW}${ROW}${NO_DATA_ROW}${FOOTER_ROW}`;

/** What the table's markup uses after it, each once: the column, then each row's parts. */
const USED = [
  'ColumnDef',
  'HeaderRowDef',
  'HeaderRow',
  'HeaderCellDef',
  'HeaderCell',
  'RowDef',
  'Row',
  'CellDef',
  'Cell',
  'NoDataRow',
  'FooterRowDef',
  'FooterRow',
  'FooterCellDef',
  'FooterCell',
];

test('a table drawn from definitions stands fed three items, holding the column with each cell and each row given the names of the columns', () => {
  const table = mounted('Table', null, '');
  assert.equal(
    table.markup,
    `<wd-table ${FED} data-kv-scope="Table">${column()}${ROWS}</wd-table>`,
  );
  assert.deepEqual(names(table), ['Table', ...USED]);
  assert.deepEqual(table.frame, ['', '']);
});

/** In a table element: the header's and the footer's cell, and each row's definition holding its row. */
const TH = headerCell('<th wd-header-cell>Header cell</th>');
const FOOTER_TD = footerCell('<td wd-footer-cell>Footer cell</td>');
const TABLE_ROWS = [
  `<ng-template [wdHeaderRowDef]=${COLUMNS}><tr wd-header-row></tr></ng-template>`,
  `<ng-template wdRowDef let-kvItem [wdRowDefColumns]=${COLUMNS}><tr wd-row></tr></ng-template>`,
  NO_DATA_ROW,
  `<ng-template [wdFooterRowDef]=${COLUMNS}><tr wd-footer-row></tr></ng-template>`,
].join('');

test('in a table element each row and cell takes the tag a table keeps; the plain row stays as it is', () => {
  const cells = `${TH}${dataCell('<td wd-cell>{{ kvItem }}</td>')}${FOOTER_TD}`;
  assert.equal(
    mounted('Table', 'table', '').markup,
    `<table wd-table ${FED} data-kv-scope="Table">${column(cells)}${TABLE_ROWS}</table>`,
  );
});

test("the cell a row drawn for each item holds stands as the table's example, with no root marked", () => {
  const cell = mounted('Cell', null, 'Cell 1');
  assert.equal(cell.markup, `<wd-table ${FED}>${column()}${ROWS}</wd-table>`);
  // The cell first: the run finds the first one the table drew.
  assert.deepEqual(names(cell), ['Cell', 'Table', ...USED.filter((name) => name !== 'Cell')]);
});

// Failed while a cell in the tag a table keeps stood in the table's own tag, `<wd-table>`, in rows
// of their own tags: outside a table element the page keeps no such cell.
test('a cell in the tag a table keeps stands in the table as a table element, each row and cell in the tag it keeps', () => {
  const cell = mounted('Cell', 'td', 'Cell 1');
  const own = '<td wd-cell data-kv-scope="Cell">Cell 1</td>';
  assert.equal(
    cell.markup,
    `<table wd-table ${FED}>${column(`${TH}${dataCell(own)}${FOOTER_TD}`)}${TABLE_ROWS}</table>`,
  );
  assert.deepEqual(new Set(names(cell)), new Set(['Table', ...USED]));
  assert.equal(names(cell)[0], 'Cell');
  // The page needs nothing around a table.
  assert.deepEqual(cell.frame, ['', '']);
});

test('a cell stands in its definition in place of its own, in the column, in the table fed three items', () => {
  const header = mounted('HeaderCell', null, 'Header cell');
  const marked = '<wd-header-cell data-kv-scope="HeaderCell">Header cell</wd-header-cell>';
  assert.equal(
    header.markup,
    `<wd-table ${FED}>${column(`${headerCell(marked)}${dataCell()}${footerCell()}`)}${ROWS}</wd-table>`,
  );
});

test("a cell's definition stands on its template in place of its own, its text in an element that carries the mark", () => {
  const definition = mounted('CellDef', null, 'Cell def');
  const own = '<ng-template wdCellDef><div data-kv-scope="CellDef">Cell def</div></ng-template>';
  assert.equal(
    definition.markup,
    `<wd-table ${FED}>${column(`${headerCell()}${own}${footerCell()}`)}${ROWS}</wd-table>`,
  );
  assert.equal(names(definition)[0], 'CellDef');
});

// Failed while the definition's template held its text alone: with no row of its own to draw the
// cells in, the table drew them in the row another definition drew last.
test("a row's definition stands given the names of the columns, in place of its own, keeping its row after its text, in the table fed three items", () => {
  const definition = mounted('HeaderRowDef', null, 'Header row def');
  const own = `<ng-template [wdHeaderRowDef]=${COLUMNS}><div data-kv-scope="HeaderRowDef">Header row def</div><wd-header-row></wd-header-row></ng-template>`;
  assert.equal(
    definition.markup,
    `<wd-table ${FED}>${column()}${own}${ROW}${NO_DATA_ROW}${FOOTER_ROW}</wd-table>`,
  );
  // What it is given is set: the run reads it not back.
  assert.equal(
    definition.reads.some((read) => read.member === 'columns'),
    false,
  );
});

test('the row drawn only when the list is empty stands in the table given none', () => {
  const empty = mounted('NoDataRow', null, 'No data row');
  const own =
    '<ng-template wdNoDataRow><div data-kv-scope="NoDataRow">No data row</div></ng-template>';
  assert.equal(
    empty.markup,
    `<wd-table [rows]="[]">${column()}${HEADER_ROW}${ROW}${own}${FOOTER_ROW}</wd-table>`,
  );
});
