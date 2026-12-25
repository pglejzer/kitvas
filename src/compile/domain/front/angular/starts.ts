// What a class throws without when it starts, the directive that gives it, the inputs its
// declaration requires, the inputs it
// reads through as objects, and the value its stand gives each: the members the class's start asks
// for, read from the class's own code and from the method of a part it hands
// itself to, and for an input the simplest value of the type the declaration files say the class
// reads it as. Read only: nothing of the package runs.

import { gives } from './asked.ts';
import { balancedAt, definitionOf, pattern } from './members.ts';
import type { Declared } from './read-package.ts';
import { type Declarations, memberType, unaliased } from './trigger.ts';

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

/** The simplest value a start tests a member for, by the kind of its type: a truthy one. */
const TRUTHY = new Map([
  ['number', '1'],
  ['boolean', 'true'],
  ['string', "'a'"],
]);
/**
 * The first value of each kind of type: what a function answers, which no start tests, so a level
 * it reads is the root's and a count it reads is none.
 */
const FIRST = new Map([
  ['number', '0'],
  ['boolean', 'false'],
  ['string', "''"],
]);

/** A type that is one value: a text in quotes with no quote or escape inside, or a number. */
const LITERAL = /^(?:'[^'"\\]*'|"[^'"\\]*"|-?\d+(?:\.\d+)?)$/;

/**
 * The simplest value of a type, as a script literal: the one of `values` for its kind, an empty
 * list for a list, a type that is one value as that value (a text in single quotes), and for a
 * function one that answers the first value of its answer (`FIRST`); the first member of a union
 * that has one. Null when none has: a class, an interface or an alias may hold anything.
 */
function simplestOf(type: string, values: ReadonlyMap<string, string>): string | null {
  const answer = answerOf(type);
  if (answer !== null) {
    const value = simplestOf(answer, FIRST);
    return value === null ? null : `() => ${value}`;
  }
  for (const one of unionOf(type)) {
    const value = values.get(one) ?? (LIST.test(one) ? '[]' : undefined);
    if (value !== undefined) return value;
    if (LITERAL.test(one)) return one.replaceAll('"', () => "'");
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

/** A call handing the class itself to a method of a field's part: `this.<field>.<method>(this)`. */
const HANDED = /\bthis\.([\w$]+)\.([\w$]+)\(this\)/g;

/**
 * The members the method `name` of the part the field `field` holds reads of what it is handed, in
 * the test of an `if`, when that method throws. The part is the first of `all` that gives what the
 * field injects.
 */
function handedTo(
  declared: Declared,
  all: readonly Declared[],
  field: string,
  name: string,
): string[] {
  const injected = new RegExp(`\\b${pattern(field)} = inject\\(([\\w$.]+)`);
  const token = injected.exec(declared.bodies.join('\n'))?.[1]?.split('.').at(-1);
  const part = all.find((one) => token !== undefined && gives(one, token));
  const head = new RegExp(`^[ \\t]*${pattern(name)}\\(([\\w$]+)\\) \\{`, 'm');
  const handed = part?.bodies.map((body) => head.exec(body)?.[1]).find((one) => one !== undefined);
  const method = part === undefined ? '' : methodOf(part.bodies, name);
  if (handed === undefined || !/\bthrow\b/.test(method)) return [];
  const read = new RegExp(`(?<![\\w$.])${pattern(handed)}\\.([\\w$]+)`, 'g');
  return [...method.matchAll(/\bif \((.*)\)/g)].flatMap(([, test = '']) =>
    [...test.matchAll(read)].map(([, member = '']) => member),
  );
}

/** A content query's first match the framework throws without once it is read. */
const REQUIRED_MATCH = /([\w$]+) = contentChild\.required\(/g;

/**
 * The members the class throws without when it starts, in reading order: each content query's first
 * match it requires (`REQUIRED_MATCH`), then, in each start hook and each method a hook calls on the
 * class: each member the test of an `if` reads in one that holds a `throw`, each member a call of
 * one of its module's functions that throw is given, but an input that starts with a value of its
 * own, each member the method of a part of the package (`all`) it hands itself to throws without
 * (`handedTo`), and each input whose field it reads a member of before anything gives one
 * (readThrough). A getter or a method read there stands for the members it reads too.
 */
export function thrownWithout(declared: Declared, all: readonly Declared[]): string[] {
  const throwing = declared.throwers.map((name) => new RegExp(`(?<![\\w$.])${pattern(name)}\\(`));
  const valued = new Set(
    declared.inputs.flatMap(({ name, initial }) =>
      initial === null || initial === 'null' ? [] : [name],
    ),
  );
  const code = declared.bodies.join('\n');
  const asked = new Set(Array.from(code.matchAll(REQUIRED_MATCH), ([, name = '']) => name));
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
      for (const name of tests.flatMap((text) => readIn(declared, text))) asked.add(name);
      for (const name of given.flatMap((text) => readIn(declared, text)))
        if (!valued.has(name)) asked.add(name);
      for (const [, field = '', name = ''] of method.matchAll(HANDED))
        for (const member of handedTo(declared, all, field, name)) asked.add(member);
      for (const name of readThrough(declared, method)) asked.add(name);
    }
  }
  return [...asked];
}

/**
 * The directive of the package that gives the first match of a content query the class of
 * `declared` throws without when it starts (`thrown`): the first, not itself, that gives what that
 * query asks for. A directive stands on a plain element and needs nothing of its own. Null when
 * there is none.
 */
export function requiresOf(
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

/** A read through members of a value, one after another: `.a`, `?.a`, `["a"]`, `?.["a"]`. */
const THROUGH = String.raw`((?:\??\.[\w$]+|(?:\?\.)?\[["'][\w$]+["']\])*)`;

/** A read of a value: the members it goes through, and whether it reads the first outright. */
type Chain = { members: string[]; outright: boolean };

/** Each read by `reader` in `text`, one that reads the value alone too (no members). */
function chainsOf(text: string, reader: string): Chain[] {
  return [...text.matchAll(new RegExp(`${reader}${THROUGH}`, 'g'))].map(([, tail = '']) => ({
    members: [...tail.matchAll(/[\w$]+/g)].map(([member = '']) => member),
    outright: !tail.startsWith('?'),
  }));
}

/** The object literal that holds each path as objects inside each other: `{ node: {} }`. */
function objectOf(paths: string[][]): string {
  const keys = [...new Set(paths.flatMap(([first]) => (first === undefined ? [] : [first])))];
  const held = keys.map((key) => {
    const inner = paths.filter(([first]) => first === key).map((path) => path.slice(1));
    return `${key}: ${objectOf(inner)}`;
  });
  return held.length === 0 ? '{}' : `{ ${held.join(', ')} }`;
}

/**
 * A member declared with nothing: a field declared bare, an input given no first value. It starts
 * with nothing when no code of the class assigns it either.
 */
const NOTHING = String.raw`(?:;| = input\((?:\)|void 0\b|\.\.\.ngDevMode \? \[void 0\b))`;

/**
 * Each read of the input `name` as the class draws: in its template and host bindings, and in the
 * expression of each member read there that only returns.
 */
function drawnReads(declared: Declared, name: string): Chain[] {
  const view = [declared.template ?? '', ...Object.values(declared.host.properties)].join('\n');
  const named = new Set([...view.matchAll(/(?<![\w$.])[\w$]+/g)].map(([one]) => one));
  const code = [...named].flatMap((one) => declared.returns[one]?.expression ?? []).join('\n');
  const read = `${pattern(name)}(?:\\(\\))?`;
  return [...chainsOf(view, `(?<![\\w$.])${read}`), ...chainsOf(code, `\\bthis\\.${read}`)];
}

/**
 * Each input the class reads through as an object of objects as it draws, with that object, when
 * what it holds otherwise throws on those reads: the empty text the framework gives it for the
 * selector's attribute of its public name (`[wdRow]`), read two members deep; nothing, read a
 * member deep outright. A read whose holder is read on its own there (tested) throws on neither.
 * The object holds every member of each read but its last.
 */
export function objectsOf(declared: Declared): Record<string, string> {
  const code = declared.bodies.join('\n');
  return Object.fromEntries(
    declared.inputs.flatMap((input): [string, string][] => {
      const reads = drawnReads(declared, input.name);
      const tested = (holder: string[]): boolean =>
        reads.some(({ members }) => members.join('.') === holder.join('.'));
      const named = new RegExp(`\\[${pattern(input.source)}\\]`).test(declared.selector);
      const text =
        named && reads.some(({ members }) => members.length > 1 && !tested(members.slice(0, 1)));
      const empty =
        new RegExp(`^[ \\t]*${pattern(input.name)}${NOTHING}`, 'm').test(code) &&
        !new RegExp(`\\bthis\\.${pattern(input.name)} = `).test(code);
      const nothing =
        empty &&
        !tested([]) &&
        reads.some(({ members, outright }) => outright && members.length > 0);
      if (!text && !nothing) return [];
      return [[input.name, objectOf(reads.map(({ members }) => members.slice(0, -1)))]];
    }),
  );
}

/** A signal input's type, `InputSignal<T>` or `ModelSignal<T>`: what it holds. */
const SIGNAL = /\b(?:Input|Model)Signal<(.+)>$/;

/**
 * Each input the declaration of `declared` requires, with the simplest value of the type the class
 * reads it as (what a signal input holds, an alias as its text): the framework throws when one is
 * read with no value. One whose type has no simplest value is left out.
 */
export function requiredOf(declared: Declared, declarations: Declarations): Record<string, string> {
  return Object.fromEntries(
    declared.inputs.flatMap((input): [string, string][] => {
      const type = input.required ? memberType(declared.className, input.name, declarations) : null;
      if (type === null) return [];
      const held = unaliased(SIGNAL.exec(type)?.[1] ?? type, declarations);
      const value = simplestOf(held, TRUTHY);
      return value === null ? [] : [[input.name, value]];
    }),
  );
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
    const value = type === null ? null : simplestOf(type, TRUTHY);
    if (value !== null) return { [name]: value };
  }
  return {};
}
