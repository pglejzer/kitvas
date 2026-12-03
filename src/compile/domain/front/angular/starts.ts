// What a class throws without when it starts, and the value its stand gives it: an input the
// class's start asks for, read from the class's own code, and the simplest value of the type the
// declaration files say the class reads it as. Read only: nothing of the package runs.

import { balancedAt, pattern } from './members.ts';
import type { Declared } from './read-package.ts';
import { type Declarations, memberType } from './trigger.ts';

/** The hook the framework calls when a component starts, once its inputs are set. */
const START = 'ngOnInit';

/** A list type, as one member of a union: `T[]`, `readonly Item<T>[]`. */
const LIST = /^(?:readonly )?[\w$.]+(?:<.+>)?\[\]$/;

/**
 * The members of a union type, split where `|` stands outside every bracket; the `>` of `=>`
 * closes none.
 */
function unionOf(type: string): string[] {
  const members: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < type.length; at += 1) {
    const char = type.charAt(at);
    if ('(<[{'.includes(char)) depth += 1;
    else if (')]}'.includes(char) || (char === '>' && type.charAt(at - 1) !== '='))
      depth = Math.max(0, depth - 1);
    else if (char === '|' && depth === 0) {
      members.push(type.slice(from, at));
      from = at + 1;
    }
  }
  members.push(type.slice(from));
  return members.map((one) => one.trim()).filter((one) => one !== '');
}

/** True when a type is a list, or a union one member of which is. */
export const holdsList = (type: string): boolean => unionOf(type).some((one) => LIST.test(one));

/** The answer of a function type, `(…) => answer`; null for any other type. */
function answerOf(type: string): string | null {
  if (!type.startsWith('(')) return null;
  let depth = 0;
  for (let at = 0; at < type.length; at += 1) {
    const char = type.charAt(at);
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    if (depth > 0) continue;
    const rest = type.slice(at + 1).trim();
    return rest.startsWith('=>') ? rest.slice(2).trim() : null;
  }
  return null;
}

/**
 * The simplest value of a type, as a script literal, truthy where the type allows it: 1 for a
 * number, true for a boolean, a text for a string, an empty list for a list, and for a function one
 * that answers the simplest value of its answer; the first member of a union that has one. Null
 * when none has: a class, an interface or an alias may hold anything.
 */
function simplestOf(type: string): string | null {
  const answer = answerOf(type);
  if (answer !== null) {
    const value = simplestOf(answer);
    return value === null ? null : `() => ${value}`;
  }
  for (const one of unionOf(type)) {
    if (one === 'number') return '1';
    if (one === 'boolean') return 'true';
    if (one === 'string') return "'a'";
    if (LIST.test(one)) return '[]';
  }
  return null;
}

/** The text of the method `name` in the class's body or a base's, the first that has it; ''. */
function methodOf(bodies: string[], name: string): string {
  const head = new RegExp(`^[ \\t]*${pattern(name)}\\([^)]*\\) \\{`, 'm');
  for (const body of bodies) {
    const found = head.exec(body);
    if (found) return balancedAt(body, found.index + found[0].length - 1);
  }
  return '';
}

/**
 * The inputs the class throws without when it starts, in reading order: in its start hook and in
 * each method the hook calls on the class, one that holds a `throw`, each input it reads in the
 * test of an `if`.
 */
function askedAtStart(declared: Declared): string[] {
  const start = methodOf(declared.bodies, START);
  const called = [...start.matchAll(/\bthis\.([\w$]+)\(/g)].map(([, name = '']) =>
    methodOf(declared.bodies, name),
  );
  const inputs = new Set(declared.inputs.map((input) => input.name));
  const asked = new Set<string>();
  for (const method of [start, ...called]) {
    if (!/\bthrow\b/.test(method)) continue;
    for (const [, test = ''] of method.matchAll(/\bif \((.*)\)/g))
      for (const [, name = ''] of test.matchAll(/\bthis\.([\w$]+)/g))
        if (inputs.has(name)) asked.add(name);
  }
  return [...asked];
}

/**
 * The input the class throws without when it starts, with the simplest value of the type the
 * class reads it as: the first of them whose type has one. One only, as a class may also throw
 * when given more than one. Empty when there is none.
 */
export function startsOf(declared: Declared, declarations: Declarations): Record<string, string> {
  for (const name of askedAtStart(declared)) {
    const type = memberType(declared.className, name, declarations);
    const value = type === null ? null : simplestOf(type);
    if (value !== null) return { [name]: value };
  }
  return {};
}
