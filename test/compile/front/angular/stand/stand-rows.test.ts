// The Angular front end's reading of a container that draws rows of cells from definitions. Its
// content queries ask for the definitions of its rows and for a directive that holds a column's
// cell definitions, and an input takes its list, its declared type an alias of a list. Each row's
// definition holds the part its attribute names, takes the names of the columns by its input whose
// declared type is iterable, draws the cells of the cell definition nearest its name, and is drawn
// in the outlet nearest its name: for each item when its class takes the item's type, only when
// the list is empty when the container asks for the first of it, else once. The rows stand in the
// order of the outlets. A template with the outlets of several directives draws each in a slot of
// its own, named for its attribute; one directive's outlet stays the default slot. A part that holds
// the column in its view stands in its place. The package is invented.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeIr } from '../../../../../src/compile/index.ts';
import { componentOf, noValues } from '../../../fixtures/ir.ts';
import {
  componentIn,
  declaration,
  declared,
  drawn,
  irOfPackage,
  packageWith,
  typesOf,
} from '../../../helpers/inline-package.ts';

/** A directive by its selector whose class takes `taken`. */
const directive = (name: string, selector: string, taken: string, more: string[] = []): string =>
  declaration(`class ${name}`, 'Directive', [`selector: "${selector}"`, ...more], [taken]);

/** A definition: a directive that takes the template it stands on. */
const definition = (name: string, attribute: string, more: string[] = []): string =>
  directive(name, `[${attribute}]`, 'template = inject(TemplateRef);', more);

/** An outlet: a directive whose class takes the view container where it stands. */
const outlet = (name: string, attribute: string): string =>
  directive(name, `[${attribute}]`, 'viewContainer = inject(ViewContainerRef);');

/** A cell of its own tag, or the table's cell `native`, that takes the column it stands in. */
const cell = (name: string, tag: string, native: string): string =>
  directive(name, `${tag}, ${native}[${tag}]`, '_column = inject(TinyColumnDef);', [
    `host: { classAttribute: "${tag}" }`,
  ]);

/** A row of its own tag, or the table's row, that draws its cells in its outlet. */
const row = (name: string, tag: string): string =>
  declaration(`class ${name}`, 'Component', [
    ...drawn(`${tag}, tr[${tag}]`, '<ng-container wdCellOutlet></ng-container>'),
    `host: { attributes: { role: "row" }, classAttribute: "${tag}" }`,
  ]);

/** A content query of the table by its field and what it asks for. */
const query = (field: string, asked: string, first = false): string =>
  `{ propertyName: "${field}", ${first ? 'first: true, ' : ''}predicate: ${asked}, descendants: true }`;

const TABLE_TEMPLATE = [
  '<ng-content></ng-content>',
  '<ng-container headerRowOutlet></ng-container>',
  '<ng-container rowOutlet></ng-container>',
  '<ng-container noDataRowOutlet></ng-container>',
  '<ng-container footerRowOutlet></ng-container>',
].join('');

const EXPORTED = [
  'TinyCell',
  'TinyCellDef',
  'TinyCellOutlet',
  'TinyColumnDef',
  'TinyFooterCell',
  'TinyFooterCellDef',
  'TinyFooterRow',
  'TinyFooterRowDef',
  'TinyFooterRowOutlet',
  'TinyHeaderCell',
  'TinyHeaderCellDef',
  'TinyHeaderRow',
  'TinyHeaderRowDef',
  'TinyHeaderRowOutlet',
  'TinyNoDataRow',
  'TinyNoDataRowOutlet',
  'TinyRow',
  'TinyRowDef',
  'TinyRowOutlet',
  'TinyTable',
  'TinyTextColumn',
];

/**
 * A column of its own: it holds the table's column in its view, with a header cell and a cell, each
 * the table's own element with the cell's attribute, as a view that draws them in any table must.
 */
const TEXT_COLUMN_TEMPLATE = [
  '<ng-container wdColumnDef>',
  '<th wd-header-cell *wdHeaderCellDef>{{ title }}</th>',
  '<td wd-cell *wdCellDef="let item">{{ item }}</td>',
  '</ng-container>',
].join('');

/**
 * The table's package: the outlets, the cells' definitions and the column that asks for them, the
 * cells, the rows' definitions (the header's and the footer's take no type, the row's takes the
 * item's), the definition of the row drawn when the list is empty, the rows, and the table, whose
 * content queries ask for the first of that definition and for the others.
 */
const TABLE = packageWith(
  '@tiny/table',
  'table',
  [
    outlet('TinyCellOutlet', 'wdCellOutlet'),
    outlet('TinyHeaderRowOutlet', 'headerRowOutlet'),
    outlet('TinyRowOutlet', 'rowOutlet'),
    outlet('TinyNoDataRowOutlet', 'noDataRowOutlet'),
    outlet('TinyFooterRowOutlet', 'footerRowOutlet'),
    definition('TinyHeaderCellDef', 'wdHeaderCellDef'),
    definition('TinyCellDef', 'wdCellDef'),
    definition('TinyFooterCellDef', 'wdFooterCellDef'),
    directive('TinyColumnDef', '[wdColumnDef]', 'name;', [
      'inputs: { name: ["wdColumnDef", "name"] }',
      `queries: [${[
        query('cell', 'TinyCellDef', true),
        query('headerCell', 'TinyHeaderCellDef', true),
        query('footerCell', 'TinyFooterCellDef', true),
      ].join(', ')}]`,
    ]),
    cell('TinyHeaderCell', 'wd-header-cell', 'th'),
    cell('TinyCell', 'wd-cell', 'td'),
    cell('TinyFooterCell', 'wd-footer-cell', 'td'),
    definition('TinyHeaderRowDef', 'wdHeaderRowDef', [
      'inputs: { columns: ["wdHeaderRowDef", "columns"] }',
    ]),
    definition('TinyRowDef', 'wdRowDef', ['inputs: { columns: ["wdRowDefColumns", "columns"] }']),
    definition('TinyFooterRowDef', 'wdFooterRowDef', [
      'inputs: { columns: ["wdFooterRowDef", "columns"] }',
    ]),
    directive('TinyNoDataRow', 'ng-template[wdNoDataRow]', 'templateRef = inject(TemplateRef);'),
    row('TinyHeaderRow', 'wd-header-row'),
    row('TinyRow', 'wd-row'),
    row('TinyFooterRow', 'wd-footer-row'),
    declaration(
      'class TinyTable',
      'Component',
      [
        ...drawn('wd-table, table[wd-table]', TABLE_TEMPLATE),
        'inputs: { rows: "rows" }',
        'host: { classAttribute: "wd-table" }',
        `queries: [${[
          query('_noData', 'TinyNoDataRow', true),
          query('_columns', 'TinyColumnDef'),
          query('_rowDefs', 'TinyRowDef'),
          query('_headerDefs', 'TinyHeaderRowDef'),
          query('_footerDefs', 'TinyFooterRowDef'),
        ].join(', ')}]`,
      ],
      ['rows;'],
    ),
    // It registers with the table it injects as optional, and throws as it starts without one.
    declaration(
      'class TinyTextColumn',
      'Component',
      [
        ...drawn('wd-text-column', TEXT_COLUMN_TEMPLATE),
        'inputs: { name: "name", title: "title" }',
      ],
      [
        '_table = inject(TinyTable, { optional: true });',
        'name;',
        'title;',
        'ngOnInit() {',
        '  if (this._table) {',
        '    this._table.addColumn(this);',
        '  } else if (typeof ngDevMode === "undefined" || ngDevMode) {',
        '    throw Error("wd-text-column: stand it in a wd-table.");',
        '  }',
        '}',
      ],
    ),
  ],
  EXPORTED,
  typesOf(
    [
      'interface TinySource<T> {',
      '    connect(): T[];',
      '}',
      'type TinyRowsInput<T> = readonly T[] | TinySource<T>;',
      ...declared('TinyHeaderRowDef', ['columns: Iterable<string>;'], 'dir', '[wdHeaderRowDef]'),
      ...declared('TinyRowDef<T>', ['columns: Iterable<string>;'], 'dir', '[wdRowDef]'),
      ...declared('TinyFooterRowDef', ['columns: Iterable<string>;'], 'dir', '[wdFooterRowDef]'),
      ...declared(
        'TinyTable<T>',
        ['get rows(): TinyRowsInput<T>;', 'set rows(rows: TinyRowsInput<T>);'],
        'cmp',
        'wd-table, table[wd-table]',
      ),
    ],
    [
      'TinyFooterRowDef',
      'TinyHeaderRowDef',
      'TinyRowDef',
      'TinyRowsInput',
      'TinySource',
      'TinyTable',
    ],
  ),
);

const IR = irOfPackage(TABLE);

test('a container whose content holds the definitions of rows and a column of cells reads each row and the column', () => {
  const table = componentIn(IR, 'TinyTable');
  assert.deepEqual(Reflect.get(table.stand, 'defines'), {
    // The row drawn for each item, the cell that holds the item, and the list's input.
    definition: 'TinyRowDef',
    part: 'TinyCell',
    data: 'rows',
    rows: [
      {
        definition: 'TinyHeaderRowDef',
        part: 'TinyHeaderRow',
        columns: 'columns',
        cells: { definition: 'TinyHeaderCellDef', part: 'TinyHeaderCell' },
        slot: 'headerRowOutlet',
        drawn: 'once',
      },
      {
        definition: 'TinyRowDef',
        part: 'TinyRow',
        columns: 'columns',
        cells: { definition: 'TinyCellDef', part: 'TinyCell' },
        slot: 'rowOutlet',
        drawn: 'each',
      },
      {
        // No part's tag stands in its attribute: it holds a plain element, and no cells.
        definition: 'TinyNoDataRow',
        part: null,
        columns: null,
        cells: null,
        slot: 'noDataRowOutlet',
        drawn: 'empty',
      },
      {
        definition: 'TinyFooterRowDef',
        part: 'TinyFooterRow',
        columns: 'columns',
        cells: { definition: 'TinyFooterCellDef', part: 'TinyFooterCell' },
        slot: 'footerRowOutlet',
        drawn: 'once',
      },
    ],
    column: 'TinyColumnDef',
  });
  // The cell that holds the item stands within the table, as the run finds it there.
  assert.equal(Reflect.get(componentIn(IR, 'TinyCell').stand, 'within'), 'TinyTable');
  for (const name of ['TinyHeaderCell', 'TinyRow', 'TinyColumnDef', 'TinyRowDef']) {
    assert.equal(Object.hasOwn(componentIn(IR, name).stand, 'within'), false, name);
  }
});

test('the outlets of several directives are each a slot of their own, named for their attribute; one directive stays the default slot', () => {
  const table = componentIn(IR, 'TinyTable');
  const outlets = ['headerRowOutlet', 'rowOutlet', 'noDataRowOutlet', 'footerRowOutlet'];
  assert.deepEqual(table.slots, [
    { name: null, select: null },
    ...outlets.map((name) => ({ name, select: null, outlet: true })),
  ]);
  assert.deepEqual(table.template, [
    { kind: 'slot', name: null, fallback: [] },
    ...outlets.map((name) => ({ kind: 'slot', name, fallback: [] })),
  ]);
  const row = componentIn(IR, 'TinyRow');
  assert.deepEqual(row.slots, [{ name: null, select: null, outlet: true }]);
  assert.deepEqual(row.template, [{ kind: 'slot', name: null, fallback: [] }]);
});

test("the run's table holds the column, each row's definition given the names of the columns, and its list", () => {
  const atRest = componentOf(describeIr(IR, noValues), 'TinyTable').examples.find(
    (example) => example.title === 'At rest',
  );
  assert.ok(atRest, 'TinyTable has an example at rest');
  const columns = `"['Tiny column def']"`;
  const markup = [
    `<wd-table [rows]="['Tiny cell 1', 'Tiny cell 2', 'Tiny cell 3']" data-kv-scope="TinyTable">`,
    '<div wdColumnDef="Tiny column def">',
    '<ng-template wdHeaderCellDef><wd-header-cell>Tiny header cell</wd-header-cell></ng-template>',
    '<ng-template wdCellDef let-kvItem><wd-cell>{{ kvItem }}</wd-cell></ng-template>',
    '<ng-template wdFooterCellDef><wd-footer-cell>Tiny footer cell</wd-footer-cell></ng-template>',
    '</div>',
    `<ng-template [wdHeaderRowDef]=${columns}><wd-header-row></wd-header-row></ng-template>`,
    `<ng-template wdRowDef let-kvItem [wdRowDefColumns]=${columns}><wd-row></wd-row></ng-template>`,
    '<ng-template wdNoDataRow><div>Tiny no data row</div></ng-template>',
    `<ng-template [wdFooterRowDef]=${columns}><wd-footer-row></wd-footer-row></ng-template>`,
    '</wd-table>',
  ].join('');
  assert.equal(atRest.mount.markup, markup);
});

test('a part that holds the column in its view stands in its place, named as the column, and the rows whose cells it holds list it', () => {
  const stand = componentIn(IR, 'TinyTextColumn').stand;
  // An optional inject its start throws without is one it stands in.
  assert.equal(stand.inside, 'TinyTable');
  assert.deepEqual(stand.asColumn, { input: 'name', cells: ['TinyCellDef', 'TinyHeaderCellDef'] });
  const atRest = componentOf(describeIr(IR, noValues), 'TinyTextColumn').examples.find(
    (example) => example.title === 'At rest',
  );
  const columns = `"['Tiny column def']"`;
  // Its cells are the table's own elements, which a page keeps only in a table: the table stands
  // as one, each row in the tag it keeps there.
  const markup = [
    `<table wd-table [rows]="['Tiny cell 1', 'Tiny cell 2', 'Tiny cell 3']">`,
    `<wd-text-column [name]="'Tiny column def'" data-kv-scope="TinyTextColumn"></wd-text-column>`,
    `<ng-template [wdHeaderRowDef]=${columns}><tr wd-header-row></tr></ng-template>`,
    `<ng-template wdRowDef let-kvItem [wdRowDefColumns]=${columns}><tr wd-row></tr></ng-template>`,
    // The footer's row draws a cell it does not hold: left out.
    '<ng-template wdNoDataRow><div>Tiny no data row</div></ng-template>',
    '</table>',
  ].join('');
  assert.equal(atRest?.mount.markup, markup);
});

// Failed while the view dropped the templates of the column's cells: the copy had no cell to draw.
test('the copy of a part that holds the column in its view draws each cell it holds when asked for it by its definition, with what the cell gives its element', () => {
  const files = describeIr(IR, noValues).files;
  const view = files.find((file) => file.path === 'components/TinyTextColumn.tsx')?.text ?? '';
  // A cell is a directive on the table's own element: that element, with the cell's host class,
  // written as the view writes its own return.
  assert.match(view, /^ {2}if \(cell === "TinyHeaderCellDef"\) return el\("th", /m);
  assert.match(view, /el\("th", .*class.*wd-header-cell/);
  assert.match(view, /^ {2}if \(cell === "TinyCellDef"\) return el\("td", .*class.*wd-cell/m);
  assert.match(view, /el\("th", [^\n]*,\n {4}text\(title\),\n {2}\);$/m);
});
