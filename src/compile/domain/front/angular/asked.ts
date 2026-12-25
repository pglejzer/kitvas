// What a declaration of the package gives and what its content queries ask for, read from the
// declarations alone: a definition, the column a container draws rows of cells from, the part that
// stands in place of that column, the named template a container draws what it holds from, the
// slots of the templates its user gives by name, and the parts its class draws by.
// Shared by where a part stands (`stand.ts`) and what its class
// throws without when it starts (`starts.ts`).

import type { IrComponent } from '../../ir.ts';
import { definitionOf, pattern } from './members.ts';
import { type Declared, TAKES_TEMPLATE } from './read-package.ts';

/** A directive whose class takes the template it stands on. */
export const onTemplate = (declared: Declared): boolean =>
  declared.kind === 'directive' && TAKES_TEMPLATE.test(declared.bodies.join('\n'));

/** True when `one` gives what `name` asks for: it is that class, extends it, or provides it. */
export const gives = (one: Declared, name: string): boolean =>
  one.className === name || one.base === name || one.provides.includes(name);

/**
 * True when `declared` is a mark on a template (`onTemplate`) that draws nothing where it stands
 * and that no content query of the package asks for: nothing of the package draws its template.
 */
export const unasked = (declared: Declared, all: readonly Declared[]): boolean =>
  onTemplate(declared) &&
  !declared.viewContainer &&
  !all.some((one) =>
    one.queries.some(({ predicate }) => predicate !== null && gives(declared, predicate)),
  );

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

/** True when a component draws what its element holds where its template says. */
export const takesContent = (declared: Declared): boolean =>
  /<ng-content\b/.test(declared.template ?? '');

/**
 * The reference name of the template `declared` draws what stands in it from, when it draws nothing
 * else its element holds: a component that takes no content, none of whose content queries asks for
 * a declaration of the package, and whose view draws at a template outlet what a content query finds
 * by a reference name. The name the first such query asks for; null for any other.
 */
export function namedOf(declared: Declared, all: readonly Declared[]): string | null {
  if (declared.kind !== 'component' || takesContent(declared)) return null;
  if (askedOf(declared, all).length > 0) return null;
  const template = declared.template ?? '';
  const drawn = (member: string): boolean =>
    new RegExp(`\\bngTemplateOutlet\\]?="[^"]*(?<![\\w$])${pattern(member)}(?![\\w$])`).test(
      template,
    );
  return declared.queries.find(({ name, ref }) => ref !== null && drawn(name))?.ref ?? null;
}

/**
 * True when `declared`, standing in `container` on the template that one draws what stands in it
 * from (`namedOf`), draws that template itself: its code reads the container's member that holds
 * it, so it would draw itself without end.
 */
export function drawsItsTemplate(
  declared: Declared,
  container: Declared | undefined,
  all: readonly Declared[],
): boolean {
  const ref = container === undefined ? null : namedOf(container, all);
  const member = container?.queries.find((one) => ref !== null && one.ref === ref)?.name;
  const code = [...declared.bodies, declared.template ?? ''].join('\n');
  return member !== undefined && new RegExp(`\\.${pattern(member)}\\b`).test(code);
}

/**
 * The slot of each template the user of `declared` marks by a reference name: one for each content
 * query that keeps the first template of such a name, named for it apart from every input and from
 * each other, with the member the query fills.
 */
export function templateSlots(
  declared: Declared,
): { member: string; slot: { name: string; select: null; template: string } }[] {
  const taken = new Set(declared.inputs.map((input) => input.name.replace(/^_+/, '')));
  return declared.queries.flatMap(({ name: member, first, ref }) => {
    if (!first || ref === null) return [];
    let name = `${ref}Template`;
    for (let n = 2; taken.has(name); n += 1) name = `${ref}Template${n}`;
    taken.add(name);
    return [{ member, slot: { name, select: null, template: ref } }];
  });
}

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

/** The members `text` reads, each getter or method of the class there with the members it reads. */
export function readIn(declared: Declared, text: string): string[] {
  const read = (part: string): string[] =>
    [...part.matchAll(/\bthis\.([\w$]+)/g)].map(([, name = '']) => name);
  return read(text).flatMap((name) => {
    const defined = definitionOf(declared.bodies, name) ?? '';
    // A getter or a method opens a body on its first line; a field is a value.
    return /\) \{$/.test(defined.split('\n')[0] ?? '') ? [name, ...read(defined)] : [name];
  });
}

/** An assignment of the class's code, `this.member = value;`, as the members are read. */
const ASSIGNED = /\bthis\.([\w$]+) = ([^;]+);/g;

/** Each content query of `declared` that asks for another component of the package, in order. */
export function askedParts(
  declared: Declared,
  all: readonly Declared[],
): { query: string; first: boolean; part: Declared }[] {
  return declared.queries.flatMap(({ name, first, predicate }) => {
    const part = all.find(
      (one) =>
        one.kind === 'component' &&
        one.className !== declared.className &&
        one.className === predicate,
    );
    return part === undefined ? [] : [{ query: name, first, part }];
  });
}

/**
 * The first component of the package a content query of `declared` asks for, whose class sets a
 * member its drawing reads (`read`) from what that query holds, asked itself or through an accessor:
 * the parts then change how it draws. Null when none.
 */
export function asksOf(
  declared: Declared,
  all: readonly Declared[],
  read: ReadonlySet<string>,
): string | null {
  const assigned = [...declared.bodies.join('\n').matchAll(ASSIGNED)];
  const found = askedParts(declared, all).find(({ query }) =>
    assigned.some(
      ([, member = '', value = '']) => read.has(member) && readIn(declared, value).includes(query),
    ),
  );
  return found?.part.className ?? null;
}
