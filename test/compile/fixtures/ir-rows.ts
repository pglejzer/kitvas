// A table that draws rows of cells from the definitions its content holds, as the front end reads
// it: a column that holds each cell's definition, each row's definition holding its row, the prop
// each row's definition takes the names of the columns by, and the outlet of the table's template
// each row is drawn in. Shared by the tests of the run and of the copy. The package, the components
// and the classes are invented.

import type { IrComponent, IrNode } from '../../../src/compile/domain/ir.ts';
import { component, element, input, slot } from './ir.ts';

/** The component with more of its stand, as the front end reads it from the package's source. */
const standing = (made: IrComponent, more: Partial<IrComponent['stand']>): IrComponent => ({
  ...made,
  stand: { ...made.stand, ...more },
});

/** A directive with no tag of its own that takes the template it stands on, inside `inside`. */
const definition = (
  name: string,
  attribute: string,
  inside: string,
  props: IrComponent['props'] = [],
): IrComponent =>
  standing(
    component(name, {
      selector: `[${attribute}]`,
      origin: { file: 'dist/widgets.mjs', kind: 'directive' },
      host: { tags: [] },
      props,
    }),
    { inside, template: true },
  );

/** The prop a row's definition takes the names of the columns by, given by the attribute `source`. */
const columns = (source: string): IrComponent['props'] => [
  { name: 'columns', source, kind: 'unknown', initial: null },
];

/** A cell of its own tag, or the table's cell `native`, that stands in the column. */
const cell = (name: string, tag: string, native: string): IrComponent =>
  standing(
    component(name, {
      selector: `${tag}, ${native}[${tag}]`,
      origin: { file: 'dist/widgets.mjs', kind: 'directive' },
      host: { tags: [tag, native], classes: [tag] },
    }),
    { inside: 'ColumnDef' },
  );

/** A row of its own tag, or the table's row, that draws its cells in its outlet. */
const row = (name: string, tag: string): IrComponent =>
  component(name, {
    selector: `${tag}, tr[${tag}]`,
    host: { tags: [tag, 'tr'], classes: [tag], attributes: { role: 'row' } },
    slots: [{ name: null, select: null, outlet: true }],
    template: [slot()],
  });

/** The outlets of the table's template, each the slot of its own kind of row. */
const OUTLETS = ['headerRowOutlet', 'rowOutlet', 'noDataRowOutlet', 'footerRowOutlet'];

/**
 * A table whose head, body and foot each stand an outlet. Its content holds a column and the
 * definition of each kind of row: the header and the footer, drawn once, the row, drawn for each
 * item of its list, and the row drawn only when the list is empty, a plain element.
 */
export const TABLE = standing(
  component('Table', {
    selector: 'wd-table, table[wd-table]',
    host: { tags: ['wd-table', 'table'], classes: ['wd-table'] },
    props: [input('rows', 'unknown')],
    slots: [
      { name: null, select: null },
      ...OUTLETS.map((name) => ({ name, select: null, outlet: true as const })),
    ],
    template: [
      element('div', 'wd-table__head', [slot('headerRowOutlet')]),
      element('div', 'wd-table__body', [slot('rowOutlet'), slot('noDataRowOutlet')]),
      element('div', 'wd-table__foot', [slot('footerRowOutlet')]),
    ],
  }),
  {
    defines: {
      definition: 'RowDef',
      part: 'Cell',
      data: 'rows',
      rows: [
        {
          definition: 'HeaderRowDef',
          part: 'HeaderRow',
          columns: 'columns',
          cells: { definition: 'HeaderCellDef', part: 'HeaderCell' },
          slot: 'headerRowOutlet',
          drawn: 'once',
        },
        {
          definition: 'RowDef',
          part: 'Row',
          columns: 'columns',
          cells: { definition: 'CellDef', part: 'Cell' },
          slot: 'rowOutlet',
          drawn: 'each',
        },
        {
          definition: 'NoDataRow',
          part: null,
          columns: null,
          cells: null,
          slot: 'noDataRowOutlet',
          drawn: 'empty',
        },
        {
          definition: 'FooterRowDef',
          part: 'FooterRow',
          columns: 'columns',
          cells: { definition: 'FooterCellDef', part: 'FooterCell' },
          slot: 'footerRowOutlet',
          drawn: 'once',
        },
      ],
      column: 'ColumnDef',
    },
  },
);

/** The column, whose name its attribute gives. */
const COLUMN_DEF = component('ColumnDef', {
  selector: '[wdColumnDef]',
  origin: { file: 'dist/widgets.mjs', kind: 'directive' },
  host: { tags: [] },
  props: [{ name: 'name', source: 'wdColumnDef', kind: 'string', initial: null }],
});

/**
 * A cell a view holds on the template of the definition `attribute` names: the table's own element
 * of `tag` with the cell's attribute `mark` and its host class, as the front end reads a directive.
 */
const held = (attribute: string, mark: string, tag: string, children: IrNode[]): IrNode => ({
  kind: 'fragment',
  name: attribute,
  children: [element(tag, mark, children, { attributes: { [mark]: '' } })],
});

/**
 * A part that stands in the table in place of the column: its own view holds the definitions of the
 * header's cell, which holds its heading, and of the cell of the row drawn for each item, each cell
 * in the table's own tag. Its class throws as it starts without a heading. Not in `TABLE_PACKAGE`.
 */
export const TEXT_COLUMN = standing(
  component('TextColumn', {
    selector: 'wd-text-column',
    host: { tags: ['wd-text-column'] },
    props: [input('name', 'string'), input('heading', 'string')],
    template: [
      held('wdHeaderCellDef', 'wd-header-cell', 'th', [
        { kind: 'value', expr: { kind: 'read', from: 'prop', name: 'heading' } },
      ]),
      held('wdCellDef', 'wd-cell', 'td', []),
    ],
  }),
  {
    inside: 'Table',
    asColumn: { input: 'name', cells: ['HeaderCellDef', 'CellDef'] },
    starts: { heading: "'Heading'" },
  },
);

/** Every component of the table's package; the cell a row drawn for each item holds stands within. */
export const TABLE_PACKAGE: IrComponent[] = [
  TABLE,
  COLUMN_DEF,
  definition('HeaderCellDef', 'wdHeaderCellDef', 'ColumnDef'),
  definition('CellDef', 'wdCellDef', 'ColumnDef'),
  definition('FooterCellDef', 'wdFooterCellDef', 'ColumnDef'),
  cell('HeaderCell', 'wd-header-cell', 'th'),
  standing(cell('Cell', 'wd-cell', 'td'), { within: 'Table' }),
  cell('FooterCell', 'wd-footer-cell', 'td'),
  definition('HeaderRowDef', 'wdHeaderRowDef', 'Table', columns('wdHeaderRowDef')),
  definition('RowDef', 'wdRowDef', 'Table', columns('wdRowDefColumns')),
  definition('FooterRowDef', 'wdFooterRowDef', 'Table', columns('wdFooterRowDef')),
  definition('NoDataRow', 'wdNoDataRow', 'Table'),
  row('HeaderRow', 'wd-header-row'),
  row('Row', 'wd-row'),
  row('FooterRow', 'wd-footer-row'),
];
