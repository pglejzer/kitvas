// A container that draws rows of cells from the definitions its content holds (`defines.rows`), on
// both sides. In the run, its content is the column, holding each cell's definition with its cell,
// then each row's definition on its template, holding its row and given the names of the columns;
// the table draws the rows and their cells itself. The copy holds the rows written out as that
// table draws them, each kind in the slot of the outlet it is drawn in. In a table element, each
// row and cell takes the tag a table part keeps.

import type { IrComponent } from '../ir.ts';
import { bindingsOf, definedBy, elementOf, ITEM, namesOf, scriptText } from './elements.ts';
import { refusedIn, TABLE_PARTS } from './in-place.ts';
import { type Catalog, label, slotProp } from './names.ts';
import { escapeText, type Filled, originalOf } from './original.ts';

type Row = NonNullable<NonNullable<IrComponent['stand']['defines']>['rows']>[number];

/** A kind of row with its components: its definition, its part, its cells' definition and part. */
type Drawn = {
  row: Row;
  definition: IrComponent;
  part: IrComponent | null;
  cells: { definition: IrComponent; part: IrComponent } | null;
};

/** The example's own markup, which stands in place of the component of its name. */
type Own = { name: string; markup: string };

/** The markup of the component `name`: the example's own when it is that one. */
const or = (own: Own | null, name: string, markup: string): string =>
  own?.name === name ? own.markup : markup;

/** The rows `container` draws, with their components; one whose definition is none left out. */
function drawnOf(container: IrComponent, all: ReadonlyMap<string, IrComponent>): Drawn[] {
  return (container.stand.defines?.rows ?? []).flatMap((row): Drawn[] => {
    const definition = all.get(row.definition);
    const cellDefinition = all.get(row.cells?.definition ?? '');
    const cellPart = all.get(row.cells?.part ?? '');
    if (definition === undefined) return [];
    const cells =
      cellDefinition === undefined || cellPart === undefined
        ? null
        : { definition: cellDefinition, part: cellPart };
    return [{ row, definition, part: all.get(row.part ?? '') ?? null, cells }];
  });
}

/** The tag `part` takes in an element of `table`: in a table part, the first one a part keeps. */
function tagIn(part: IrComponent, table: string): string {
  const [first = 'div'] = part.host.tags;
  if (!TABLE_PARTS.includes(table)) return first;
  const kept = part.host.tags.find((tag) => TABLE_PARTS.some((parent) => !refusedIn(parent, tag)));
  return kept ?? first;
}

/**
 * What a row's definition is given, by member, as script literals: the names of the columns, that
 * is the one column's name, the label `namesOf` gives it. A part that stands in place of the column
 * (`stand.asColumn`) is given that name in the input it is named by. Empty for any other component.
 */
export function columnsGiven(
  one: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
): Record<string, string> {
  const named = one.stand.asColumn?.input;
  const replaced = all.get(one.stand.inside ?? '')?.stand.defines?.column;
  if (named !== undefined && replaced !== undefined)
    return { [named]: scriptText(label(replaced)) };
  for (const container of all.values()) {
    const { rows, column } = container.stand.defines ?? {};
    const row = rows?.find((each) => each.definition === one.name);
    if (row?.columns && column !== undefined)
      return { [row.columns]: `[${scriptText(label(column))}]` };
  }
  return {};
}

/**
 * Each cell's definition the rows draw, once, holding its cell in `table`: the item, in the cell of
 * the row drawn for each, else its label.
 */
function cellsMarkup(drawn: Drawn[], table: string, own: Own | null): string {
  const seen = new Set<string>();
  return drawn
    .map(({ row, cells }) => {
      if (cells === null || seen.has(cells.definition.name)) return '';
      seen.add(cells.definition.name);
      const each = row.drawn === 'each';
      const text = each ? `{{ ${ITEM} }}` : label(cells.part.name);
      const cell = elementOf(cells.part, text, '', tagIn(cells.part, table));
      const inner = or(own, cells.part.name, cell);
      return or(own, cells.definition.name, definedBy(cells.definition, inner, each));
    })
    .join('');
}

/**
 * The run's content of `container` in `table` when it draws rows from definitions: the column
 * holding each cell's definition, then each row's definition holding its row (one with no part
 * holds its label in a plain element), given the names of the columns. `own` stands in place of the
 * component of its name, or of the column when it stands for one (`stand.asColumn`): then only the
 * rows whose cells it holds, or that hold none, stand. With the components it uses, and whether
 * `own` is the row drawn only when the list is empty. Null for any other container, and when `own`
 * is none of those components.
 */
export function rowsMarkup(
  container: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
  table: string,
  own: Own | null,
): { markup: string; uses: IrComponent[]; empty: boolean } | null {
  const column = all.get(container.stand.defines?.column ?? '');
  if (column === undefined) return null;
  const kept = own === null ? undefined : all.get(own.name)?.stand.asColumn?.cells;
  const drawn = drawnOf(container, all).filter(
    ({ cells }) => kept === undefined || cells === null || kept.includes(cells.definition.name),
  );
  const columnElement =
    own !== null && kept !== undefined
      ? own.markup
      : or(own, column.name, elementOf(column, cellsMarkup(drawn, table, own), namesOf(column)));
  const rows = drawn.map(({ row, definition, part }) => {
    const inner =
      part === null
        ? `<div>${label(definition.name)}</div>`
        : or(own, part.name, elementOf(part, '', '', tagIn(part, table)));
    const given = bindingsOf(definition, Object.entries(columnsGiven(definition, all)));
    return or(own, definition.name, definedBy(definition, inner, row.drawn === 'each', given));
  });
  const uses = [
    ...(kept === undefined ? [column] : []),
    ...drawn.flatMap(({ definition, part, cells }) => [
      definition,
      ...(part === null ? [] : [part]),
      ...(cells === null || kept !== undefined ? [] : [cells.definition, cells.part]),
    ]),
  ];
  if (own !== null && kept === undefined && !uses.some((one) => one.name === own.name)) return null;
  const empty = drawn.some(({ row }) => row.drawn === 'empty' && row.definition === own?.name);
  return { markup: `${columnElement}${rows.join('')}`, uses, empty };
}

/**
 * The cells' definitions the column `holder` holds in the run, when a container draws rows from it
 * (`rowsMarkup`), with `own` in place of the one of its name or of its cell. Null for any other
 * column, and when `own` is none of those.
 */
export function columnMarkup(
  holder: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
  own: Own,
): string | null {
  const container = [...all.values()].find((one) => one.stand.defines?.column === holder.name);
  const drawn = container === undefined ? [] : drawnOf(container, all);
  const held = drawn.some(
    ({ cells }) => cells !== null && [cells.definition.name, cells.part.name].includes(own.name),
  );
  return container === undefined || !held
    ? null
    : cellsMarkup(drawn, container.host.tags[0] ?? 'div', own);
}

type Markup = { code: string; html: string };

/** `part` in an element of `table`, holding `inner`, as the copy's code and its original draw it. */
function written(part: IrComponent, table: string, inner: Markup, catalog: Catalog): Markup {
  const tag = tagIn(part, table);
  const shown = tag === part.host.tags[0] ? null : tag;
  const filled: Filled = { values: {}, tag: shown, children: inner.html, slots: {} };
  const html = originalOf(catalog.component(part.name) ?? part, filled, catalog, {}, false).html;
  const prop = shown === null ? '' : ` tag=${JSON.stringify(shown)}`;
  const code =
    inner.code === ''
      ? `<${part.name}${prop} />`
      : `<${part.name}${prop}>${inner.code}</${part.name}>`;
  return { code, html: html ?? '' };
}

/**
 * The copy's content of `container` in `table` when it draws rows from definitions, `texts` the
 * items of its list: each row with a part written out as the run's table draws it. The row drawn
 * for each item stands once for each, its cell holding the item; any other once, its cell holding
 * the cell's label; the row drawn only when the list is empty nowhere, as the list is never empty.
 * Each kind stands in the slot of its outlet: as a prop of the code (several in a fragment) and as
 * the HTML of the original's slot; one with no slot as the children. With the components the code
 * names, once each, as they first stand. Null for any other container.
 */
export function rowsWritten(
  container: IrComponent,
  all: ReadonlyMap<string, IrComponent>,
  catalog: Catalog,
  texts: string[],
  table: string,
): { props: string; children: Markup; slots: Record<string, string>; imports: string[] } | null {
  if (container.stand.defines?.column === undefined) return null;
  const placed = new Map<string | null, Markup[]>();
  const names = new Set<string>();
  for (const { row, part, cells } of drawnOf(container, all)) {
    if (row.drawn === 'empty' || part === null) continue;
    names.add(part.name);
    if (cells !== null) names.add(cells.part.name);
    const shown = row.drawn === 'each' ? texts : [label(cells?.part.name ?? part.name)];
    const rows = shown.map((text) => {
      const item = { code: text, html: escapeText(text) };
      const cell =
        cells === null ? { code: '', html: '' } : written(cells.part, table, item, catalog);
      return written(part, table, cell, catalog);
    });
    placed.set(row.slot, [...(placed.get(row.slot) ?? []), ...rows]);
  }
  const joined = (list: Markup[]): Markup => ({
    code: list.map((one) => one.code).join(''),
    html: list.map((one) => one.html).join(''),
  });
  const named = [...placed].flatMap(([slot, list]) => (slot === null ? [] : [{ slot, list }]));
  const props = named.map(({ slot, list }) => {
    const { code } = joined(list);
    return ` ${slotProp(slot)}={${list.length === 1 ? code : `<>${code}</>`}}`;
  });
  return {
    props: props.join(''),
    children: joined(placed.get(null) ?? []),
    slots: Object.fromEntries(
      named.map(({ slot, list }): [string, string] => [slot, joined(list).html]),
    ),
    imports: [...names],
  };
}
