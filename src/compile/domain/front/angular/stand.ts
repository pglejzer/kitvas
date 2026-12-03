// How the source's own markup stands a component, for a run of the real package: its opening tag
// for each host tag, the attributes its element holds there, the binding that gives each input a
// script literal, the component of the package it must stand in, and what a parent of the package
// gives it: the definition and the list it draws its part from, what its class throws without
// when it starts, and the part its content query asks for when what it holds changes the drawing.
// Read from the source only: nothing of the package runs.

import type { IrComponent } from '../../ir.ts';
import { alternatives } from '../../selector.ts';
import { pattern } from './members.ts';
import type { Declared } from './read-package.ts';
import { holdsList, startsOf } from './starts.ts';
import { type Declarations, memberType } from './trigger.ts';

/** The selector's alternative for `tag`, else its first with no tag; '' when it has neither. */
function ownOf(selector: string, tag: string): string {
  const asked = selector
    .replace(/:not\([^)]*\)/g, '')
    .split(',')
    .map((one) => one.trim());
  return (
    asked.find((one) => /^[A-Za-z][\w-]*/.exec(one)?.[0].toLowerCase() === tag) ??
    asked.find((one) => !/^[A-Za-z]/.test(one)) ??
    ''
  );
}

/** The host tags a stand opens: a `div` when there is none. */
const shownTags = (tags: string[]): string[] => (tags.length === 0 ? ['div'] : tags);

/**
 * The opening tag of `tag` with what the selector's alternative for it asks, as written (the
 * source's attribute names keep their case): a class, an attribute and its value.
 */
function opening(selector: string, tag: string): string {
  const own = ownOf(selector, tag);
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

/** What a class takes, not as optional: `inject(X)` and a factory's `{ token: X }`, in order. */
const TAKEN = /\binject\(([\w$.]+)([^)]*)\)|\{ token: ([\w$.]+)([^}]*)\}/g;

function takenBy(declared: Declared): string[] {
  return [...declared.bodies.join('\n').matchAll(TAKEN)].flatMap(
    ([, injected, injectedRest, dep, depRest]) => {
      const token = injected ?? dep ?? '';
      const optional = /\boptional: true\b/.test(injectedRest ?? depRest ?? '');
      return token === '' || optional ? [] : [token.split('.').at(-1) ?? token];
    },
  );
}

const takesContent = (declared: Declared): boolean => /<ng-content\b/.test(declared.template ?? '');

/**
 * The component of the package `declared` must stand in: the first it takes that is the class of a
 * component, or whose token components give in their providers, the first of those that takes
 * content; null when none.
 */
function insideOf(declared: Declared, all: readonly Declared[]): string | null {
  const parts = all.filter(
    (one) => one.kind === 'component' && one.className !== declared.className,
  );
  for (const token of takenBy(declared)) {
    const found =
      parts.find((one) => one.className === token) ??
      parts.find((one) => one.provides.includes(token) && takesContent(one));
    if (found !== undefined) return found.className;
  }
  return null;
}

/** A class that takes its element's template: a definition another class draws a part from. */
const TAKES_TEMPLATE = /\b(?:inject\(|token: )(?:[\w$]+\.)?TemplateRef\b/;

type Defines = NonNullable<IrComponent['stand']['defines']>;

/**
 * A component whose content query asks for a definition draws a part from it for each item of a
 * list. The package's own definition (the directive asked for, or one that extends or
 * gives it, whose class takes its element's template); the first of the package's declarations
 * with a tag that takes the component (its class, or a token it gives); and the first input whose
 * declared type is a list, or a union one member of which is. Null unless all three are found.
 */
function definesOf(
  declared: Declared,
  all: readonly Declared[],
  declarations: Declarations,
): Defines | null {
  const asked = new Set(declared.queries.flatMap(({ predicate }) => predicate ?? []));
  const definition = all.find(
    (one) =>
      one.kind === 'directive' &&
      [one.className, one.base ?? '', ...one.provides].some((name) => asked.has(name)) &&
      TAKES_TEMPLATE.test(one.bodies.join('\n')),
  );
  const taken = new Set([declared.className, ...declared.provides]);
  const part = all.find(
    (one) =>
      one.className !== declared.className &&
      alternatives(one.selector).some((alternative) => alternative.tag !== null) &&
      takenBy(one).some((token) => taken.has(token)),
  );
  const data = declared.inputs.find((input) => {
    const type = memberType(declared.className, input.name, declarations);
    return type !== null && holdsList(type);
  });
  if (definition === undefined || part === undefined || data === undefined) return null;
  return { definition: definition.className, part: part.className, data: data.name };
}

/** An assignment of the class's code, `this.member = value;`, as the members are read. */
const ASSIGNED = /\bthis\.([\w$]+) = ([^;]+);/g;

/** Each content query of `declared` that asks for another component of the package, in order. */
function askedParts(
  declared: Declared,
  all: readonly Declared[],
): { query: string; part: Declared }[] {
  return declared.queries.flatMap(({ name, predicate }) => {
    const part = all.find(
      (one) =>
        one.kind === 'component' &&
        one.className !== declared.className &&
        one.className === predicate,
    );
    return part === undefined ? [] : [{ query: name, part }];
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
 * (`this.<member>.forEach((part, at) => part.<index>.set(at))`). Null when none.
 */
function queriedOf(
  declared: Declared,
  all: readonly Declared[],
  read: ReadonlySet<string>,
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
    return { member: kept, part: part.className, content, index: index ?? null };
  }
  return null;
}

/**
 * The stand of `declared` on its host `tags`, among every declaration of the package, in order,
 * with the types the package's declaration files give its members and the members its drawing
 * reads (`read`). What a parent of the package gives it is there only when there is some.
 */
export function standOf(
  declared: Declared,
  tags: string[],
  all: readonly Declared[],
  declarations: Declarations,
  read: ReadonlySet<string>,
): IrComponent['stand'] {
  const defines = definesOf(declared, all, declarations);
  const starts = startsOf(declared, declarations);
  const asks = asksOf(declared, all, read);
  const queried = queriedOf(declared, all, read);
  return {
    from: declared.from,
    opens: shownTags(tags).map((tag) => opening(declared.selector, tag)),
    gives: Object.fromEntries(
      declared.inputs.map((input): [string, [string, string]] => [
        input.name,
        [` [${input.source}]="`, '"'],
      ]),
    ),
    inside: insideOf(declared, all),
    ...(defines === null ? {} : { defines }),
    ...(Object.keys(starts).length === 0 ? {} : { starts }),
    ...(asks === null ? {} : { asks }),
    ...(queried === null ? {} : { queried }),
  };
}
