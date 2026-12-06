// What a class takes from where it stands, read from its code: each token, whether it can stand
// without it, and the services of the package it takes that nothing of the package gives. Read
// only: nothing of the package runs.

import type { IrComponent } from '../../ir.ts';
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
