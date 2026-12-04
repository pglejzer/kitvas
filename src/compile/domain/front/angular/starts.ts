// What a class throws without when it starts, and the value its stand gives it: the members the
// class's start asks for, read from the class's own code, and for an input the simplest value of
// the type the declaration files say the class reads it as. Read only: nothing of the package runs.

import { balancedAt, definitionOf, pattern } from './members.ts';
import type { Declared } from './read-package.ts';
import { type Declarations, memberType } from './trigger.ts';

/**
 * The hooks the framework calls as a component starts: as its inputs are set, then once its inputs,
 * content and view are.
 */
const STARTS = ['ngOnChanges', 'ngOnInit', 'ngAfterContentInit', 'ngAfterViewInit'];

/**
 * A list type, or what iterates one, as one member of a union: `T[]`, `readonly Item<T>[]`,
 * `Iterable<T>`.
 */
const LIST = /^(?:readonly )?[\w$.]+(?:<.+>)?\[\]$|^Iterable<.+>$/;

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

/** The members `text` reads, each getter or method of the class there with the members it reads. */
function readIn(declared: Declared, text: string): string[] {
  const read = (part: string): string[] =>
    [...part.matchAll(/\bthis\.([\w$]+)/g)].map(([, name = '']) => name);
  return read(text).flatMap((name) => {
    const defined = definitionOf(declared.bodies, name) ?? '';
    // A getter or a method opens a body on its first line; a field is a value.
    return /\) \{$/.test(defined.split('\n')[0] ?? '') ? [name, ...read(defined)] : [name];
  });
}

/**
 * The input whose setter alone gives `field` a value: a field declared without one that no other
 * code of the class assigns. Null for any other field.
 */
function setterOf(declared: Declared, field: string): string | null {
  const body = declared.bodies.join('\n');
  if (!new RegExp(`^[ \\t]*${pattern(field)};$`, 'm').test(body)) return null;
  const assigned = new RegExp(`\\bthis\\.${pattern(field)} = `, 'g');
  const count = (code: string): number => code.match(assigned)?.length ?? 0;
  const all = count(body);
  const input = declared.inputs.find(
    (one) => count(methodOf(declared.bodies, `set ${one.name}`)) === all,
  );
  return all === 0 || input === undefined ? null : input.name;
}

/**
 * The inputs `method` reads a member of through a field only that input's setter gives, never
 * testing the field on its own first (`this.<field> &&`, `this.<field>?.`).
 */
function readThrough(declared: Declared, method: string): string[] {
  const through = new Set(
    [...method.matchAll(/\bthis\.([\w$]+)\.(?=[\w$])/g)].map(([, name = '']) => name),
  );
  return [...through].flatMap((field) =>
    new RegExp(`\\bthis\\.${pattern(field)}(?![\\w$.])`).test(method)
      ? []
      : (setterOf(declared, field) ?? []),
  );
}

/**
 * The members the class throws without when it starts, in reading order. In each start hook and
 * each method a hook calls on the class: each member the test of an `if` reads in one that holds a
 * `throw`, each member a call of one of its module's functions that throw is given, and each input
 * whose field it reads a member of before anything gives one (readThrough). A getter or a method
 * read there stands for the members it reads too.
 */
export function thrownWithout(declared: Declared): string[] {
  const throwing = declared.throwers.map((name) => new RegExp(`(?<![\\w$.])${pattern(name)}\\(`));
  const asked = new Set<string>();
  for (const hook of STARTS) {
    const start = methodOf(declared.bodies, hook);
    const called = [...start.matchAll(/\bthis\.([\w$]+)\(/g)].map(([, name = '']) =>
      methodOf(declared.bodies, name),
    );
    for (const method of [start, ...called]) {
      const tests = /\bthrow\b/.test(method)
        ? [...method.matchAll(/\bif \((.*)\)/g)].map(([, test = '']) => test)
        : [];
      const given = method.split('\n').filter((line) => throwing.some((call) => call.test(line)));
      for (const text of [...tests, ...given])
        for (const name of readIn(declared, text)) asked.add(name);
      for (const name of readThrough(declared, method)) asked.add(name);
    }
  }
  return [...asked];
}

/**
 * The input the class throws without when it starts (`thrown`), with the simplest value of the
 * type the class reads it as: the first of them whose type has one. One only, as a class may also
 * throw when given more than one. Empty when there is none.
 */
export function startsOf(
  declared: Declared,
  declarations: Declarations,
  thrown: readonly string[],
): Record<string, string> {
  const inputs = new Set(declared.inputs.map((input) => input.name));
  for (const name of thrown) {
    if (!inputs.has(name)) continue;
    const type = memberType(declared.className, name, declarations);
    const value = type === null ? null : simplestOf(type);
    if (value !== null) return { [name]: value };
  }
  return {};
}
