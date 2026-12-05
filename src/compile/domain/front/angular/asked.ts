// What a declaration of the package gives and what its content queries ask for, read from the
// declarations alone: a definition, the column a container draws rows of cells from, and the part
// that stands in place of that column. Shared by where a part stands (`stand.ts`) and what its class
// throws without when it starts (`starts.ts`).

import type { IrComponent } from '../../ir.ts';
import { pattern } from './members.ts';
import { type Declared, TAKES_TEMPLATE } from './read-package.ts';

/** A directive whose class takes the template it stands on. */
export const onTemplate = (declared: Declared): boolean =>
  declared.kind === 'directive' && TAKES_TEMPLATE.test(declared.bodies.join('\n'));

/** True when `one` gives what `name` asks for: it is that class, extends it, or provides it. */
export const gives = (one: Declared, name: string): boolean =>
  one.className === name || one.base === name || one.provides.includes(name);

/** The attribute a selector asks for first (`[wdRowDef]` asks `wdRowDef`); '' when it asks none. */
export const attributeOf = (selector: string): string => /\[([\w-]+)/.exec(selector)?.[1] ?? '';

/**
 * Each content query of `declared` with the first declaration of the package that gives what it
 * asks for, and whether it keeps only its first match.
 */
export function askedOf(
  declared: Declared,
  all: readonly Declared[],
): { one: Declared; first: boolean }[] {
  return declared.queries.flatMap(({ predicate, first }) => {
    const one = all.find((each) => predicate !== null && gives(each, predicate));
    return one === undefined ? [] : [{ one, first }];
  });
}

/**
 * The column `declared` draws rows of cells from: the first directive its content query asks for
 * whose own content queries ask for the definitions of cells. Undefined when none.
 */
export const columnOf = (declared: Declared, all: readonly Declared[]): Declared | undefined =>
  askedOf(declared, all).find(
    ({ one }) => !onTemplate(one) && askedOf(one, all).some((cell) => onTemplate(cell.one)),
  )?.one;

/**
 * For a part whose view holds the column of the container it stands in (`columnOf`), its template
 * naming the column's attribute: its input of the member the column is named by (the input that
 * attribute gives), and each definition of cells the column asks for whose attribute its template
 * names. Null for any other.
 */
export function asColumnOf(
  declared: Declared,
  container: Declared | undefined,
  all: readonly Declared[],
): NonNullable<IrComponent['stand']['asColumn']> | null {
  const column = container === undefined ? undefined : columnOf(container, all);
  const attribute = attributeOf(column?.selector ?? '');
  const named = column?.inputs.find((one) => one.source === attribute)?.name;
  const input = declared.inputs.find((one) => one.name === named);
  const names = (asked: string): boolean =>
    asked !== '' &&
    new RegExp(`(?<![\\w$-])${pattern(asked)}(?![\\w$-])`).test(declared.template ?? '');
  if (column === undefined || input === undefined || !names(attribute)) return null;
  const cells = askedOf(column, all).flatMap(({ one }) =>
    onTemplate(one) && names(attributeOf(one.selector)) ? [one.className] : [],
  );
  return { input: input.name, cells };
}
