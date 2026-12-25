// What a class takes from where it stands, read from its code: each token, whether it can stand
// without it, and the services of the package it takes that nothing of the package gives; the part
// that may hold it, with the fields that hold what that part gives, and the parent that draws the
// template of its content. Read only: nothing of the package runs.

import type { IrComponent } from '../../ir.ts';
import { gives, takesContent } from './asked.ts';
import { pattern } from './members.ts';
import type { Declared, DeclaredService } from './read-package.ts';
import { partsWritten, thrownWithout } from './starts.ts';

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

/** Whether the own providers of `giver` give a token the class of `taker` takes (`TAKEN`). */
export const feeds = (giver: Declared, taker: Declared): boolean =>
  [...taker.bodies.join('\n').matchAll(TAKEN)].some(([, ref, injected, , dep, , got]) =>
    giver.provides.includes((ref ?? injected ?? dep ?? got ?? '').split('.').at(-1) ?? ''),
  );

/** What a class cannot stand without, in order (`tokensOf`). */
export const takenBy = (declared: Declared, all: readonly Declared[]): string[] =>
  tokensOf(declared, all).flatMap(({ token, needed }) => (needed ? [token] : []));

/** Where a declaration stands: the one it stands in (null when none) and the others around it. */
type Placed = { inside: string | null; around: string[] };

/**
 * The declarations, not `declared`, whose content query asks for it and whose code or view reads
 * the template its own view query keeps (`firstTemplate`), itself, in what its class makes of it
 * (`this.portal = new Portal(this.<member>, …)`, for one no other part may hold), or by a getter of
 * its class that reads either: each draws that template, so what `declared` holds shows only where
 * such a one draws it.
 */
export function drawersOf(declared: Declared, all: readonly Declared[]): Declared[] {
  const member = declared.firstTemplate;
  if (member === null) return [];
  const code = declared.bodies.join('\n');
  const own = `\\bthis\\.${pattern(member)}(?![\\w$])`;
  const makes = new RegExp(`\\bthis\\.([\\w$]+) = new [\\w$.]+\\([^;]*${own}`, 'g');
  const made = [...code.matchAll(makes)].map(([, name = '']) => name);
  const held = made.length > 0 && holderOf(declared, all) === null ? [member, ...made] : [member];
  const either = held.map(pattern).join('|');
  const getter = new RegExp(
    `\\bget ([\\w$]+)\\(\\) \\{[^}]*\\bthis\\.(?:${either})(?![\\w$])`,
    'g',
  );
  const getters = [...code.matchAll(getter)].map(([, name = '']) => name);
  const reads = new RegExp(`\\.(?:${[either, ...getters.map(pattern)].join('|')})(?![\\w$])`);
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

/**
 * `made`, whose class is `declared`, with the first component whose template writes it (`stand.view`)
 * when it is a directive: that view gives it what it needs, which nothing does alone. One no
 * template writes, and a component, as it is: a view's own nodes name the components it draws.
 */
export function viewedIn(
  made: IrComponent,
  declared: Declared,
  all: readonly Declared[],
): IrComponent {
  if (declared.kind === 'component') return made;
  const view = all.find((one) =>
    partsWritten(one, [declared]).some(({ parts }) => parts.length > 0),
  );
  return view === undefined ? made : { ...made, stand: { ...made.stand, view: view.className } };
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
 * order: what it reads of where it stands is all it shows. Else the directive a part of its view
 * needs around it (`aroundParts`). Null when none.
 */
export function holderOf(declared: Declared, all: readonly Declared[]): string | null {
  const optional = tokensOf(declared, all).flatMap(({ token, needed }) => (needed ? [] : [token]));
  const others = all.filter((one) => one.className !== declared.className);
  const asking = others.find(
    (one) =>
      optional.some((token) => gives(one, token)) &&
      one.queries.some(({ predicate }) => predicate !== null && gives(declared, predicate)),
  );
  if (asking !== undefined) return asking.className;
  if ((declared.template ?? '').trim() !== '') return aroundParts(declared, others);
  for (const token of optional) {
    const found = others.find(
      (one) => one.kind === 'component' && takesContent(one) && gives(one, token),
    );
    if (found !== undefined) return found.className;
  }
  return null;
}

/**
 * The first directive of `others` that gives a token a part the template of `declared` writes
 * cannot stand without, and that neither `declared` nor another part it writes gives: a person puts
 * it around `declared`, on an element that draws nothing of its own. Null when none, and for one
 * the template of another writes, which gives it what it needs there.
 */
function aroundParts(declared: Declared, others: readonly Declared[]): string | null {
  const parts = new Set(partsWritten(declared, others).flatMap((each) => each.parts));
  const here = [declared, ...parts];
  const needed = [...parts]
    .flatMap((one) => takenBy(one, others))
    .filter((token) => !here.some((one) => gives(one, token)));
  const found = others.find(
    (one) => one.kind === 'directive' && needed.some((token) => gives(one, token)),
  );
  const written = (): boolean =>
    others.some((one) => partsWritten(one, [declared]).some(({ parts }) => parts.length > 0));
  return found === undefined || written() ? null : found.className;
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
 * Each service of the package (`services`) the class of `declared`, or of a part its template
 * writes, cannot stand without that no declaration of the package gives: the application gives such
 * a one, so the run does. By name, with the module that offers it, in the package's order.
 */
export function providesOf(
  declared: Declared,
  all: readonly Declared[],
  services: readonly DeclaredService[],
): NonNullable<IrComponent['stand']['provides']> {
  const parts = new Set(partsWritten(declared, all).flatMap((each) => each.parts));
  const taken = new Set([declared, ...parts].flatMap((one) => takenBy(one, all)));
  return services.flatMap(({ className, from }) =>
    taken.has(className) && !all.some((one) => one.provides.includes(className))
      ? [{ name: className, from }]
      : [],
  );
}
