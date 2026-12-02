// How the source's own markup stands a component, for a run of the real package: its opening tag
// for each host tag, the binding that gives each input a script literal, and the component of the
// package it must stand in. Read from the source only: nothing of the package runs.

import type { IrComponent } from '../../ir.ts';
import type { Declared } from './read-package.ts';

/**
 * The opening tag of `tag` with what the selector's alternative for it asks, as written (the
 * source's attribute names keep their case): a class, an attribute and its value.
 */
function opening(selector: string, tag: string): string {
  const asked = selector
    .replace(/:not\([^)]*\)/g, '')
    .split(',')
    .map((one) => one.trim());
  const own =
    asked.find((one) => /^[A-Za-z][\w-]*/.exec(one)?.[0].toLowerCase() === tag) ??
    asked.find((one) => !/^[A-Za-z]/.test(one)) ??
    '';
  const classes = [...own.matchAll(/\.([\w-]+)/g)].map(([, name = '']) => name);
  const attributes = [...own.matchAll(/\[([\w-]+)(?:=["']?([^\]"']*)["']?)?\]/g)].map(
    ([, name = '', value]) => (value === undefined ? ` ${name}` : ` ${name}="${value}"`),
  );
  const marked = classes.length === 0 ? '' : ` class="${classes.join(' ')}"`;
  return `<${tag}${marked}${attributes.join('')}`;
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

/** The stand of `declared` on its host `tags`, among every declaration of the package, in order. */
export function standOf(
  declared: Declared,
  tags: string[],
  all: readonly Declared[],
): IrComponent['stand'] {
  return {
    from: declared.from,
    opens: (tags.length === 0 ? ['div'] : tags).map((tag) => opening(declared.selector, tag)),
    gives: Object.fromEntries(
      declared.inputs.map((input): [string, [string, string]] => [
        input.name,
        [` [${input.source}]="`, '"'],
      ]),
    ),
    inside: insideOf(declared, all),
  };
}
