// How the source's own markup stands a component, for a run of the real package: its opening tag
// for each host tag, the attributes its element holds there, the binding that gives each input a
// script literal, the declaration of the package it must stand in (on a template, for one that
// takes it), and what a parent of the package gives it: the definition and the list it draws its
// part from (or the rows of cells it draws from definitions), what its class throws without when
// it starts, the part its content query asks for when what it holds changes the drawing, the part
// it cannot start without, and the components its inputs need. One that stands alone names the
// declaration that may hold it; one on a template, the boolean input its parent draws it by. A part
// may stand beside its other forms, or in place of the column of the container it stands in
// (`asked.ts`). What its class takes is read in `needs.ts`. Read from the source only: nothing of
// the package runs.

import type { IrComponent } from '../../ir.ts';
import { alternatives } from '../../selector.ts';
import {
  asColumnOf,
  askedOf,
  attributeOf,
  columnOf,
  drawsItsTemplate,
  gives,
  namedOf,
  onTemplate,
  takesContent,
} from './asked.ts';
import { computedOf } from './computed.ts';
import { pattern } from './members.ts';
import type { Tools } from './names.ts';
import { drawnIn, drawsTemplatesOf, FORM_CONTROL, holderOf, providesOf, takenBy } from './needs.ts';
import type { Declared, DeclaredService } from './read-package.ts';
import { holdsList, objectsOf, requiredOf, startsOf, thrownWithout } from './starts.ts';
import { type Declarations, memberType, namesIn, typed, unaliased } from './trigger.ts';
import { heldIn, nearest } from './words.ts';

/** The selector's alternatives, as written, without what each must not be (`:not(…)`). */
const formsIn = (selector: string): string[] =>
  selector
    .replace(/:not\([^)]*\)/g, '')
    .split(',')
    .map((one) => one.trim());

/** The selector's alternative for `tag`, else its first with no tag (a template's is none); '' when none. */
function ownOf(selector: string, tag: string): string {
  const asked = formsIn(selector);
  return (
    asked.find((one) => /^[A-Za-z][\w-]*/.exec(one)?.[0].toLowerCase() === tag) ??
    // One with no tag, or on the framework's template, which is no element of the page.
    asked.find((one) => !/^[A-Za-z]/.test(one) || one.startsWith('ng-template')) ??
    ''
  );
}

/** The host tags a stand opens: a `div` when there is none. */
const shownTags = (tags: string[]): string[] => (tags.length === 0 ? ['div'] : tags);

/**
 * The opening tag of `tag` with what the selector's alternative `own` asks, as written (the
 * source's attribute names keep their case): a class, an attribute and its value.
 */
function opening(own: string, tag: string): string {
  const classes = [...own.matchAll(/\.([\w-]+)/g)].map(([, name = '']) => name);
  const attributes = [...own.matchAll(/\[([\w-]+)(?:=["']?([^\]"']*)["']?)?\]/g)].map(
    ([, name = '', value]) => (value === undefined ? ` ${name}` : ` ${name}="${value}"`),
  );
  const marked = classes.length === 0 ? '' : ` class="${classes.join(' ')}"`;
  return `<${tag}${marked}${attributes.join('')}`;
}

/**
 * For each host tag the stand opens, the attributes its element holds at rest, in lower case as
 * HTML compares them: those its opening asks for, and the host's own.
 */
export function attributesAtRest(declared: Declared, tags: string[]): Map<string, Set<string>> {
  const own = Object.keys(declared.host.attributes);
  return new Map(
    shownTags(tags).map((tag): [string, Set<string>] => {
      const asked = [...ownOf(declared.selector, tag).matchAll(/\[([\w-]+)/g)].map(
        ([, name = '']) => name,
      );
      return [tag, new Set([...asked, ...own].map((name) => name.toLowerCase()))];
    }),
  );
}

/**
 * The declaration of the package `declared` must stand in (null when none), and the others it must
 * stand in too. One that takes its template stands in the first whose content query asks for what
 * it gives. Any other stands in what it takes: for each token, the component of that class, else
 * the first that gives it and draws what its element holds (a directive, a component that takes
 * content, or one that draws it from a named template, `namedOf`); of those, the one none of the
 * others stands in, as each of the others gives what it holds what it needs. The rest of them that
 * one does not stand in itself are `around`: it takes what each gives, so it stands in each.
 * Failing those, the first component that gives a token it takes, which draws it only once opened:
 * or, when another part that takes content takes that token too, that part, which it draws.
 */
function insideOf(
  declared: Declared,
  all: readonly Declared[],
): { inside: string | null; around: string[] } {
  const others = all.filter((one) => one.className !== declared.className);
  if (onTemplate(declared)) {
    const asks = others.find((one) =>
      one.queries.some(({ predicate }) => predicate !== null && gives(declared, predicate)),
    );
    return { inside: asks?.className ?? null, around: [] };
  }
  const tokens = takenBy(declared, all);
  const holds = (one: Declared): boolean =>
    one.kind === 'directive' || takesContent(one) || namedOf(one, all) !== null;
  const givers = tokens.flatMap((token) => {
    const found =
      others.find((one) => one.kind === 'component' && one.className === token) ??
      others.find((one) => gives(one, token) && holds(one));
    return found === undefined ? [] : [found];
  });
  const standsIn = (one: Declared, outer: Declared): boolean =>
    one !== outer && takenBy(one, all).some((token) => gives(outer, token));
  const inner = givers.find((one) => !givers.some((other) => standsIn(other, one))) ?? givers[0];
  if (inner !== undefined) {
    const rest = givers.filter((one) => one !== inner && !standsIn(inner, one));
    return { inside: inner.className, around: [...new Set(rest.map((one) => one.className))] };
  }
  for (const token of tokens) {
    const opens = others.find((one) => one.kind === 'component' && gives(one, token));
    if (opens === undefined) continue;
    const through = others.find((one) => takesContent(one) && takenBy(one, all).includes(token));
    return { inside: (through ?? opens).className, around: [] };
  }
  return { inside: null, around: [] };
}

/** Where `declared` stands among `all`, and the one that may hold it when it stands in none. */
export function placeOf(declared: Declared, all: readonly Declared[]) {
  const placed = drawnIn(declared, insideOf(declared, all), all);
  const host = all.find((one) => one.className === placed.inside);
  // One that draws the template it would stand on there stands within that part, which draws it.
  const within = drawsItsTemplate(declared, host, all) ? placed.inside : null;
  const inside = within === null ? placed.inside : null;
  const holder = inside === null ? holderOf(declared, all) : null;
  return { inside, around: placed.around, within, holder };
}

/**
 * The boolean input of `parent` its code reads where it draws the template `declared` stands on:
 * the first one read after the content query that asks for what `declared` gives, in the statement
 * that reads that query first. Null when none.
 */
function shownWhenOf(declared: Declared, parent: Declared): string | null {
  const flags = new Set(
    parent.inputs.flatMap(({ name, kind }) => (kind === 'boolean' ? [name] : [])),
  );
  const body = parent.bodies.join('\n');
  for (const { name, predicate } of parent.queries) {
    if (predicate === null || !gives(declared, predicate)) continue;
    const first = new RegExp(`\\bthis\\.${pattern(name)}(?![\\w$])[^;]*`).exec(body)?.[0] ?? '';
    const read = [...first.matchAll(/\bthis\.([\w$]+)/g)].map(([, member = '']) => member);
    const shown = read.find((member) => flags.has(member));
    if (shown !== undefined) return shown;
  }
  return null;
}

type Defines = NonNullable<IrComponent['stand']['defines']>;
type Row = NonNullable<Defines['rows']>[number];

/**
 * The first input the class of `declared` reads as a list, or as what iterates one: its declared
 * type, or the text of the alias it names, is one, or a union one member of which is.
 */
const listInput = (
  declared: Declared,
  declarations: Declarations,
): Declared['inputs'][number] | undefined =>
  declared.inputs.find((input) => {
    const type = memberType(declared.className, input.name, declarations);
    return type !== null && holdsList(unaliased(type, declarations));
  });

/**
 * The rows `declared` draws from the definitions its content queries ask for, given a column: a
 * directive it asks for whose own content queries ask for the definitions of cells. Each row's
 * definition holds the part a tag of whose words stands in its attribute (`heldIn`), and takes the
 * names of the columns by the first input it reads as a list. Then it draws the cells of the
 * column's definition nearest its attribute (`nearest`), with the part held in that one's, and is
 * drawn in the outlet nearest its attribute: only when the list is empty when `declared` keeps the
 * first of it alone, for each item when its class takes a type (the item's), else once. In the
 * order of the outlets.
 */
function rowsOf(
  declared: Declared,
  all: readonly Declared[],
  declarations: Declarations,
  slots: IrComponent['slots'],
  column: Declared,
): Row[] {
  const tags = all.flatMap((one) =>
    one.className === declared.className
      ? []
      : alternatives(one.selector).flatMap(({ tag }) => (tag === null ? [] : [{ tag, one }])),
  );
  const partOf = (definition: Declared): string | null =>
    heldIn(attributeOf(definition.selector), tags, ({ tag }) => tag)?.one.className ?? null;
  const cellDefinitions = askedOf(column, all).flatMap(({ one }) => (onTemplate(one) ? [one] : []));
  const outlets = slots.flatMap(({ name, outlet }) => (outlet && name !== null ? [name] : []));
  const rows = askedOf(declared, all).flatMap(({ one, first }): Row[] => {
    const attribute = attributeOf(one.selector);
    if (!onTemplate(one) || attribute === '') return [];
    const columns = listInput(one, declarations)?.name ?? null;
    const cell =
      columns === null
        ? undefined
        : nearest(attribute, cellDefinitions, (each) => attributeOf(each.selector));
    const held = cell === undefined ? null : partOf(cell);
    const cells =
      cell === undefined || held === null ? null : { definition: cell.className, part: held };
    const each = typed(one.className, declarations) ? 'each' : 'once';
    return [
      {
        definition: one.className,
        part: partOf(one),
        columns,
        cells,
        slot: nearest(attribute, outlets, (name) => name) ?? null,
        drawn: first ? 'empty' : each,
      },
    ];
  });
  const place = (slot: string | null): number =>
    slot === null ? outlets.length : outlets.indexOf(slot);
  return rows.sort((a, b) => place(a.slot) - place(b.slot));
}

/**
 * A component whose content query asks for a definition draws a part from it for each item of a
 * list, given by its first input it reads as a list (`listInput`). One that asks for a column too
 * draws rows of cells (`rowsOf`): the row drawn for each item is the definition, the cell it draws
 * the part, else that row's own part. Any other: the package's own definition (the directive asked
 * for, or one that extends or gives it, whose class takes its element's template), and the first
 * of the package's declarations with a tag that takes the component (its class, or a token it
 * gives). Null unless all are found.
 */
function definesOf(
  declared: Declared,
  all: readonly Declared[],
  declarations: Declarations,
  slots: IrComponent['slots'],
): Defines | null {
  const data = listInput(declared, declarations);
  if (data === undefined) return null;
  const column = columnOf(declared, all);
  if (column !== undefined) {
    const rows = rowsOf(declared, all, declarations, slots, column);
    const each = rows.find((row) => row.drawn === 'each');
    const part = each?.cells?.part ?? each?.part ?? null;
    if (each === undefined || part === null) return null;
    return { definition: each.definition, part, data: data.name, rows, column: column.className };
  }
  const asked = new Set(declared.queries.flatMap(({ predicate }) => predicate ?? []));
  const definition = all.find(
    (one) => onTemplate(one) && [...asked].some((name) => gives(one, name)),
  );
  const taken = new Set([declared.className, ...declared.provides]);
  const part = all.find(
    (one) =>
      one.className !== declared.className &&
      alternatives(one.selector).some((alternative) => alternative.tag !== null) &&
      takenBy(one, all).some((token) => taken.has(token)),
  );
  if (definition === undefined || part === undefined) return null;
  return { definition: definition.className, part: part.className, data: data.name };
}

/** An assignment of the class's code, `this.member = value;`, as the members are read. */
const ASSIGNED = /\bthis\.([\w$]+) = ([^;]+);/g;

/** Each content query of `declared` that asks for another component of the package, in order. */
function askedParts(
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
 * member its drawing reads (`read`) from what that query holds: the parts then change how it
 * draws. Null when none.
 */
function asksOf(
  declared: Declared,
  all: readonly Declared[],
  read: ReadonlySet<string>,
): string | null {
  const assigned = [...declared.bodies.join('\n').matchAll(ASSIGNED)];
  const found = askedParts(declared, all).find(({ query }) => {
    const from = new RegExp(`\\bthis\\.${pattern(query)}(?![\\w$])`);
    return assigned.some(([, member = '', value = '']) => read.has(member) && from.test(value));
  });
  return found?.part.className ?? null;
}

/** A template that opens with the component's content: `<ng-template><ng-content>`. */
const CONTENT_FIRST = /^\s*<ng-template>\s*<ng-content\b/;

/**
 * The member the drawing of `declared` reads (`read`) that its code fills again with what a content
 * query finds each time that changes (`this.<query>.changes…this.<member>.reset(`, in one
 * statement), with the component of the package the query asks for. Its content is the part's
 * member a view query fills with its first template when that template opens with the part's
 * content; its index, the part's signal the code sets to the place of each part among them
 * (`this.<member>.forEach((part, at) => part.<index>.set(at))`); what the part computes from the
 * component that the copy can work out on each part (`computedOf`), when it computes some. Null
 * when none.
 */
function queriedOf(
  declared: Declared,
  all: readonly Declared[],
  read: ReadonlySet<string>,
  tools: Tools,
): NonNullable<IrComponent['stand']['queried']> | null {
  const body = declared.bodies.join('\n');
  for (const { query, part } of askedParts(declared, all)) {
    const kept = new RegExp(
      `\\bthis\\.${pattern(query)}\\.changes\\b[^;]*?\\bthis\\.([\\w$]+)\\.reset\\(`,
    ).exec(body)?.[1];
    if (kept === undefined || !read.has(kept)) continue;
    const index = new RegExp(
      `\\bthis\\.${pattern(kept)}\\.forEach\\(\\(([\\w$]+),\\s*([\\w$]+)\\)\\s*=>\\s*\\1\\.([\\w$]+)\\.set\\(\\2\\)`,
    ).exec(body)?.[3];
    const content = CONTENT_FIRST.test(part.template ?? '') ? part.firstTemplate : null;
    const computed = computedOf(part, declared, index ?? null, tools);
    return {
      member: kept,
      part: part.className,
      content,
      index: index ?? null,
      ...(Object.keys(computed).length === 0 ? {} : { computed }),
    };
  }
  return null;
}

/**
 * The directive of the package that gives the first match of a content query the class of
 * `declared` throws without when it starts (`thrown`): the first, not itself, that gives what that
 * query asks for. A directive stands on a plain element and needs nothing of its own. Null when
 * there is none.
 */
function requiresOf(
  declared: Declared,
  all: readonly Declared[],
  thrown: readonly string[],
): string | null {
  for (const member of thrown) {
    const query = declared.queries.find(({ name, first }) => first && name === member);
    const asked = query?.predicate ?? null;
    if (asked === null) continue;
    const found = all.find(
      (one) =>
        one.kind === 'directive' && one.className !== declared.className && gives(one, asked),
    );
    if (found !== undefined) return found.className;
  }
  return null;
}

/**
 * Each input the class of `declared` needs that takes a component of the package, with that
 * component's name: one its declaration requires, or one its start throws without (`thrown`), whose
 * declared type names a component of the package.
 */
function refersOf(
  declared: Declared,
  all: readonly Declared[],
  declarations: Declarations,
  thrown: readonly string[],
): Record<string, string> {
  const components = new Set(
    all.flatMap((one) => (one.kind === 'component' ? [one.className] : [])),
  );
  return Object.fromEntries(
    declared.inputs.flatMap((input): [string, string][] => {
      if (!input.required && !thrown.includes(input.name)) return [];
      const type = memberType(declared.className, input.name, declarations) ?? '';
      const named = namesIn(type).find((name) => components.has(name));
      return named === undefined ? [] : [[input.name, named]];
    }),
  );
}

/**
 * The opening of each alternative of the selector of `declared` but the one its `tag` opens, when
 * the part it stands in (`container`) asks for it in a list that part's start throws without: that
 * part takes them together, so it stands beside one of each. Empty for any other.
 */
function formsOf(
  declared: Declared,
  tag: string,
  container: Declared | undefined,
  all: readonly Declared[],
): string[] {
  if (container === undefined) return [];
  const thrown = thrownWithout(container, all);
  const listed = container.queries.some(
    ({ name, first, predicate }) =>
      !first && predicate !== null && gives(declared, predicate) && thrown.includes(name),
  );
  if (!listed) return [];
  const own = ownOf(declared.selector, tag);
  return formsIn(declared.selector)
    .filter((form) => form !== own)
    .map((form) => opening(form, /^[A-Za-z][\w-]*/.exec(form)?.[0] ?? 'div'));
}

/**
 * The stand of `declared` on its host `tags`, among every declaration of the package, in order,
 * with the types the package's declaration files give its members, the members its drawing reads
 * (`read`), the parser that reads a part's expressions (`tools`) and its template's slots. What a
 * parent of the package gives it, and what it needs beside it, are there only when there is some;
 * so is the input its parent draws it by, for one on a template (`shownWhenOf`). One whose content
 * a parent draws from its template stands in that parent (`drawnIn`). It starts with a
 * value in each input its declaration requires, then the one its start throws without; `services`
 * are the package's, of which it names those the run must give (`providesOf`).
 */
export function standOf(
  declared: Declared,
  tags: string[],
  all: readonly Declared[],
  declarations: Declarations,
  read: ReadonlySet<string>,
  tools: Tools,
  slots: IrComponent['slots'],
  services: readonly DeclaredService[],
): IrComponent['stand'] {
  const thrown = thrownWithout(declared, all);
  const defines = definesOf(declared, all, declarations, slots);
  const starts = {
    ...objectsOf(declared),
    ...requiredOf(declared, declarations),
    ...startsOf(declared, declarations, thrown),
  };
  const asks = asksOf(declared, all, read);
  const every = askedParts(declared, all).filter(({ first }) => !first);
  const finds = every.map(({ part }) => part.className);
  const queried = queriedOf(declared, all, read, tools);
  const requires = requiresOf(declared, all, thrown);
  const refers = refersOf(declared, all, declarations, thrown);
  const { inside, around, within, holder } = placeOf(declared, all);
  const drawsTemplates = drawsTemplatesOf(declared, all);
  const named = namedOf(declared, all);
  const provides = providesOf(declared, all, services);
  const container = all.find((one) => one.className === inside);
  const parent = onTemplate(declared) ? container : undefined;
  const shownWhen = parent === undefined ? null : shownWhenOf(declared, parent);
  const forms = formsOf(declared, shownTags(tags)[0] ?? 'div', container, all);
  const asColumn = asColumnOf(declared, container, all);
  return {
    from: declared.from,
    opens: shownTags(tags).map((tag) => opening(ownOf(declared.selector, tag), tag)),
    gives: Object.fromEntries(
      declared.inputs.map((input): [string, [string, string]] => [
        input.name,
        [` [${input.source}]="`, '"'],
      ]),
    ),
    inside,
    ...(around.length === 0 ? {} : { around }),
    ...(named === null ? {} : { named }),
    ...(provides.length === 0 ? {} : { provides }),
    ...(takenBy(declared, all).includes(FORM_CONTROL) ? { controlled: true as const } : {}),
    ...(holder === null ? {} : { holder }),
    ...(onTemplate(declared) ? { template: true as const } : {}),
    ...(shownWhen === null ? {} : { shownWhen }),
    ...(within === null ? {} : { within }),
    ...(defines === null ? {} : { defines }),
    ...(Object.keys(starts).length === 0 ? {} : { starts }),
    ...(asks === null ? {} : { asks }),
    ...(finds.length === 0 ? {} : { finds }),
    ...(queried === null ? {} : { queried }),
    ...(drawsTemplates === null ? {} : { drawsTemplatesOf: drawsTemplates }),
    ...(requires === null ? {} : { requires }),
    ...(Object.keys(refers).length === 0 ? {} : { refers }),
    ...(forms.length === 0 ? {} : { forms }),
    ...(asColumn === null ? {} : { asColumn }),
  };
}
