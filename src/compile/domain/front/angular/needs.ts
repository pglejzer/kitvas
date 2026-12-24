// What a class takes from where it stands, read from its code: each token, whether it can stand
// without it, and the services of the package it takes that nothing of the package gives; the part
// that may hold it, with the fields that hold what that part gives, and the parent that draws the
// template of its content. Read only: nothing of the package runs.

import type { IrComponent } from '../../ir.ts';
import { gives, takesContent } from './asked.ts';
import { pattern } from './members.ts';
import type { Declared, DeclaredService } from './read-package.ts';
import { thrownWithout } from './starts.ts';

/**
 * What a class takes (`inject(X)`, through `forwardRef` too, a factory's `{ token: X }`, an
 * injector's `get(X)` given no value for when none is found), in order.
 */
const TAKEN =
  /\binject\((?:forwardRef\(\(\) => ([\w$.]+)\)|([\w$.]+))([^)]*)\)|\{ token: ([\w$.]+)([^}]*)\}|[iI]njector\.get\(([\w$.]+)\)/g;

/** The framework's token of the form control a directive puts on a form element. */
export const FORM_CONTROL = 'NgControl';

/** True when the class's code throws once it finds a field empty: `if (!this.<field>…) { throw`. */
const throwsWithout = (body: string, field: string): boolean =>
  new RegExp(`\\bif \\(!this\\.${pattern(field)}(?![\\w$])[^{]*\\{\\s*throw\\b`).test(body);

/**
 * Each token a class takes, in order, and whether it cannot stand without it: one it takes not as
 * optional, or injects as optional into a field its code throws without, or its start does. One a
 * root provider gives is left out: no parent need give it; so is one its own providers give, and one
 * it takes from its own element only (`self: true`), which no parent can give.
 */
export function tokensOf(
  declared: Declared,
  all: readonly Declared[],
): { token: string; needed: boolean }[] {
  const body = declared.bodies.join('\n');
  const throws = (field: string): boolean =>
    throwsWithout(body, field) || thrownWithout(declared, all).includes(field);
  return [...body.matchAll(TAKEN)].flatMap((match) => {
    const [, ref, injected, injectedRest, dep, depRest, got] = match;
    const token = ref ?? injected ?? dep ?? got ?? '';
    const options = injectedRest ?? depRest ?? '';
    const optional = /\boptional: true\b/.test(options);
    const at = match.index ?? 0;
    const field = /([\w$]+) = $/.exec(body.slice(Math.max(0, at - 80), at))?.[1];
    const needed = !optional || (field !== undefined && throws(field));
    const name = token.split('.').at(-1) ?? token;
    const given = declared.provided.has(name) || declared.provides.includes(name);
    return name === '' || given || /\bself: true\b/.test(options) ? [] : [{ token: name, needed }];
  });
}

/** What a class cannot stand without, in order (`tokensOf`). */
export const takenBy = (declared: Declared, all: readonly Declared[]): string[] =>
  tokensOf(declared, all).flatMap(({ token, needed }) => (needed ? [token] : []));

/** Where a declaration stands: the one it stands in (null when none) and the others around it. */
type Placed = { inside: string | null; around: string[] };

/**
 * The declarations, not `declared`, whose content query asks for it and whose code or view reads
 * the template its own view query keeps (`firstTemplate`): each draws that template, so what
 * `declared` holds shows only where such a one draws it.
 */
function drawersOf(declared: Declared, all: readonly Declared[]): Declared[] {
  const member = declared.firstTemplate;
  if (member === null) return [];
  const reads = new RegExp(`\\.${pattern(member)}(?![\\w$])`);
  return all.filter(
    (one) =>
      one.className !== declared.className &&
      one.queries.some(({ predicate }) => predicate !== null && gives(declared, predicate)) &&
      reads.test([...one.bodies, one.template ?? ''].join('\n')),
  );
}

/**
 * Where `declared` stands, given where what it takes places it (`placed`): in the first declaration
 * that draws the template of its content (`drawersOf`), with the one it took from around it, unless
 * that one draws it already.
 */
export function drawnIn(declared: Declared, placed: Placed, all: readonly Declared[]): Placed {
  const drawers = drawersOf(declared, all);
  const [drawer] = drawers.some((one) => one.className === placed.inside) ? [] : drawers;
  if (drawer === undefined) return placed;
  const around = placed.inside === null ? placed.around : [...placed.around, placed.inside];
  return { inside: drawer.className, around };
}

/** The first other declaration that draws the template of `declared`'s content; null when none. */
export const drawsTemplatesOf = (declared: Declared, all: readonly Declared[]): string | null =>
  all.find((one) => drawersOf(one, all).some((drawer) => drawer.className === declared.className))
    ?.className ?? null;

/**
 * The declaration of the package that may hold `declared`, which stands alone and there when alone
 * it draws nothing: the first, not itself, that gives a token it takes as optional and whose content
 * query asks for it. Else, for one whose own view draws nothing (a directive, or an empty
 * template), the first component that takes content and gives the first such token it takes in
 * order: what it reads of where it stands is all it shows. Null when none.
 */
export function holderOf(declared: Declared, all: readonly Declared[]): string | null {
  const optional = tokensOf(declared, all).flatMap(({ token, needed }) => (needed ? [] : [token]));
  const others = all.filter((one) => one.className !== declared.className);
  const asking = others.find(
    (one) =>
      optional.some((token) => gives(one, token)) &&
      one.queries.some(({ predicate }) => predicate !== null && gives(declared, predicate)),
  );
  if (asking !== undefined || (declared.template ?? '').trim() !== '')
    return asking?.className ?? null;
  for (const token of optional) {
    const found = others.find(
      (one) => one.kind === 'component' && takesContent(one) && gives(one, token),
    );
    if (found !== undefined) return found.className;
  }
  return null;
}

/** A field, or a constructor's local, that is an optional inject and nothing else (rule 1). */
const OPTIONAL_HELD =
  /^( {2}| {4}const )([\w$]+) = inject\(([\w$.]+), \{\s*optional: true\s*\}\);\r?$/gm;

/**
 * The fields of the class of `declared` that hold what its `holder` gives, or are set from a
 * constructor's local that does: null, or worked out from null, only where it stands alone.
 */
export function fromHolder(declared: Declared, holder: Declared): string[] {
  const body = declared.bodies.join('\n');
  return [...body.matchAll(OPTIONAL_HELD)].flatMap(([, lead, name = '', token = '']) => {
    if (!gives(holder, token.split('.').at(-1) ?? token)) return [];
    if (lead === '  ') return [name];
    const set = `^ {4}this\\.([\\w$]+) = [^;]*(?<![\\w$.])${pattern(name)}(?![\\w$])[^;]*;`;
    return [...body.matchAll(new RegExp(set, 'gm'))].map(([, field = '']) => field);
  });
}

/**
 * Each service of the package (`services`) the class of `declared` cannot stand without that no
 * declaration of the package gives: the application gives such a one, so the run does. By name,
 * with the module that offers it, in the package's order.
 */
export function providesOf(
  declared: Declared,
  all: readonly Declared[],
  services: readonly DeclaredService[],
): NonNullable<IrComponent['stand']['provides']> {
  const taken = new Set(takenBy(declared, all));
  return services.flatMap(({ className, from }) =>
    taken.has(className) && !all.some((one) => one.provides.includes(className))
      ? [{ name: className, from }]
      : [],
  );
}
