// What the copy of a part of a table is when the run held it whole: the run drew the table with its
// rows, the part in its place, so the copy stands in the table's copy with the rows written out in
// the slots of their outlets, the part where the run drew it. A cell, or a cell's definition, stands
// in place of that cell in each row of its kind; a row's definition before the row it keeps; the row
// drawn only when the list is empty in its own slot, with no row drawn for an item; a part that
// stands for the column in each row whose cell it holds, asked for that cell, which its copy draws
// from its own view. The column draws nothing in the copy, so none stands there. Around a cell in
// the tag a table keeps, the table stands as a table element.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CompiledExample } from '../../../../src/compile/domain/back/describe.ts';
import { type Drawn, describeIr } from '../../../../src/compile/index.ts';
import { componentOf, irOf, noValues } from '../../fixtures/ir.ts';
import { TABLE_PACKAGE, TEXT_COLUMN } from '../../fixtures/ir-rows.ts';

/** The example of `name` titled `title`, which the run held whole, among the table's package. */
function heldWhole(name: string, title: string): CompiledExample {
  const html = `<wd-table><div data-kv-scope="${name}"></div></wd-table>`;
  const whole = (one: string): Drawn | undefined =>
    one === name ? { html, values: {}, whole: true } : undefined;
  const compiled = describeIr(irOf([...TABLE_PACKAGE, TEXT_COLUMN]), noValues, whole);
  const found = componentOf(compiled, name).examples.find((example) => example.title === title);
  assert.ok(found, `${name} has an example titled ${title}`);
  return found;
}

const HEADER = '<HeaderRow><HeaderCell>Header cell</HeaderCell></HeaderRow>';
const FOOTER = '<FooterRow><FooterCell>Footer cell</FooterCell></FooterRow>';
/** The row drawn for each of the three items, each holding `cell` given the item's number. */
const rows = (cell: (at: number) => string): string =>
  [1, 2, 3].map((at) => `<Row>${cell(at)}</Row>`).join('');
const ROWS = rows((at) => `<Cell>Cell ${at}</Cell>`);

// Failed while the copy stood in the column in the table, `<Table><ColumnDef><CellDef>…`: the
// table's copy draws nothing of its content, so it drew an empty table where the run drew its rows.
test("a cell's definition the run held whole stands in place of its cell in each row, in the table's copy with its rows written out", () => {
  const definition = heldWhole('CellDef', 'At rest');
  const own = rows(() => '<CellDef>Cell def</CellDef>');
  assert.equal(
    definition.code,
    `<Table headerRowOutlet={${HEADER}} rowOutlet={<>${own}</>} footerRowOutlet={${FOOTER}} />`,
  );
  // The parts the code names: no column, and no cell where its definition stands.
  assert.deepEqual(definition.imports, [
    'CellDef',
    'Table',
    'HeaderRow',
    'HeaderCell',
    'Row',
    'FooterRow',
    'FooterCell',
  ]);
});

// Failed while the copy stood in the column in the table, which drew none of its rows; then while
// the cell in the tag a table keeps stood in rows of their own tags, in the table's own tag: the
// page keeps no such cell outside a table element.
test('a cell in the tag a table keeps, held whole, stands in each row of its kind in the table as a table element, each row and cell in the tag it keeps', () => {
  const cell = heldWhole('Cell', 'tag: td');
  const header = '<HeaderRow tag="tr"><HeaderCell tag="th">Header cell</HeaderCell></HeaderRow>';
  const own = '<Row tag="tr"><Cell tag="td">Cell 1</Cell></Row>'.repeat(3);
  const footer = '<FooterRow tag="tr"><FooterCell tag="td">Footer cell</FooterCell></FooterRow>';
  assert.equal(
    cell.code,
    `<Table tag="table" headerRowOutlet={${header}} rowOutlet={<>${own}</>} footerRowOutlet={${footer}} />`,
  );
  // The run stood it in the table element too.
  assert.match(cell.mount.markup, /^<table wd-table /);
  assert.deepEqual(cell.imports, [
    'Cell',
    'Table',
    'HeaderRow',
    'HeaderCell',
    'Row',
    'FooterRow',
    'FooterCell',
  ]);
});

// Failed while the copy stood as the table's content, `<Table><HeaderRowDef>…`, which the table's
// copy draws nowhere; then while it stood in place of its row, as the run's template held no row
// and the table drew that row's cells in the row another definition drew last.
test("a row's definition the run held whole stands in the slot of its outlet before the row it keeps, as the run's template holds them", () => {
  const definition = heldWhole('HeaderRowDef', 'At rest');
  const own = '<HeaderRowDef>Header row def</HeaderRowDef>';
  assert.equal(
    definition.code,
    `<Table headerRowOutlet={<>${own}${HEADER}</>} rowOutlet={<>${ROWS}</>} footerRowOutlet={${FOOTER}} />`,
  );
  assert.deepEqual(definition.imports, [
    'HeaderRowDef',
    'Table',
    'HeaderRow',
    'HeaderCell',
    'Row',
    'Cell',
    'FooterRow',
    'FooterCell',
  ]);
  // The definition of the row drawn for each item stands before each of its rows.
  const each = heldWhole('RowDef', 'At rest');
  const kept = [1, 2, 3].map((at) => `<RowDef>Row def</RowDef><Row><Cell>Cell ${at}</Cell></Row>`);
  assert.equal(
    each.code,
    `<Table headerRowOutlet={${HEADER}} rowOutlet={<>${kept.join('')}</>} footerRowOutlet={${FOOTER}} />`,
  );
  assert.match(
    each.mount.markup,
    /<ng-template wdRowDef [^>]*><div data-kv-scope="RowDef">Row def<\/div><wd-row><\/wd-row><\/ng-template>/,
  );
});

// Failed while the copy stood as the table's content, which the table's copy draws nowhere.
test('the row drawn only when the list is empty stands in its slot, with no row drawn for an item, as the run fed the table none', () => {
  const empty = heldWhole('NoDataRow', 'At rest');
  const own = '<NoDataRow>No data row</NoDataRow>';
  assert.equal(
    empty.code,
    `<Table headerRowOutlet={${HEADER}} noDataRowOutlet={${own}} footerRowOutlet={${FOOTER}} />`,
  );
  assert.deepEqual(empty.imports, [
    'NoDataRow',
    'Table',
    'HeaderRow',
    'HeaderCell',
    'FooterRow',
    'FooterCell',
  ]);
  // The run fed the table no item.
  assert.match(empty.mount.markup, /^<wd-table \[rows\]="\[\]">/);
});

// Failed while the copy stood alone: it draws nothing where it stands, and the page rendered nothing;
// then while it stood as the table's content, `<Table …><TextColumn /></Table>`, among cells that
// held their labels: the package draws no element of it, only the cells its own view holds, each in
// a row of its kind, and the header's holds the heading the run gave it.
test('a part that stands for the column, held whole, stands in each row whose cell it holds, asked for that cell and fed what the run fed it, in the table as a table element', () => {
  const column = heldWhole('TextColumn', 'At rest');
  const own = (cell: string): string =>
    `<TextColumn cell="${cell}" name={'Column def'} heading={'Heading'} />`;
  const header = `<HeaderRow tag="tr">${own('HeaderCellDef')}</HeaderRow>`;
  const each = `<Row tag="tr">${own('CellDef')}</Row>`.repeat(3);
  // No footer's row: it draws a cell the part does not hold.
  assert.equal(
    column.code,
    `<Table tag="table" headerRowOutlet={${header}} rowOutlet={<>${each}</>} />`,
  );
  assert.deepEqual(column.imports, ['TextColumn', 'Table', 'HeaderRow', 'Row']);
  // The run stood it in the table element too, its cells being the table's own, given the same.
  assert.match(column.mount.markup, /^<table wd-table /);
  assert.match(column.mount.markup, /<tr wd-header-row><\/tr>/);
  assert.match(
    column.mount.markup,
    /<wd-text-column [^>]*\[heading\]="'Heading'"[^>]*data-kv-scope="TextColumn"><\/wd-text-column>/,
  );
});

// Failed while the view of such a part held nothing of its cells: asked for one, it drew nothing.
test('the copy of a part that stands for the column draws the cell it is asked for, as its view holds it, and no element of its own', () => {
  const compiled = describeIr(irOf([...TABLE_PACKAGE, TEXT_COLUMN]), noValues);
  const view = compiled.files.find((file) => file.path === 'components/TextColumn.tsx')?.text ?? '';
  assert.match(view, /^ {2}cell\?: string;$/m);
  // Each written as the view writes its own return: the cell's element, its children a step in.
  assert.match(view, /^ {2}if \(cell === "HeaderCellDef"\) return el\("th", /m);
  assert.match(view, /el\("th", .*class.*wd-header-cell.*,\n {4}text\(heading\),\n {2}\);$/m);
  assert.match(view, /^ {2}if \(cell === "CellDef"\) return el\("td", .*class.*wd-cell.*\);$/m);
  // A column of the table's own asks nothing of the kind.
  const plain = compiled.files.find((file) => file.path === 'components/ColumnDef.tsx')?.text ?? '';
  assert.doesNotMatch(plain, /cell\?: string/);
});
