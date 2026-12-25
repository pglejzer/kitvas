// What a class throws without when it starts, the directive that gives it, the inputs its
// declaration requires, the inputs it
// reads through as objects, itself or in a part its template hands them to, and the value its
// stand gives each: the members the class's start asks
// for, read from the class's own code and from the method of a part it hands
// itself to, and for an input the simplest value of the type the declaration files say the class
// reads it as. Read only: nothing of the package runs.

import { gives, readIn } from './asked.ts';
import { balancedAt, pattern } from './members.ts';
import type { Declared } from './read-package.ts';
import { type Declarations, memberType, parted, unaliased } from './trigger.ts';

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

/** True when a type is a list, or a union one member of which is. */
export const holdsList = (type: string): boolean => parted(type, '|').some((one) => LIST.test(one));

/** The answer of a function type, `(…) => answer`; null for any other type. */
export function answerOf(type: string): string | null {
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
  for (const one of parted(type, '|')) {
    const value = values.get(one) ?? (LIST.test(one) ? '[]' : undefined);
    if (value !== undefined) return value;
    if (LITERAL.test(one)) return one.replaceAll('"', () => "'");
  }
  return null;
}

/** The simplest value of a type a class starts with, or reads an item's member as. */
export const simplest = (type: string): string | null => simplestOf(type, TRUTHY);

/** The text of the method `name` in the class's body or a base's, the first that has it; ''. */
function methodOf(bodies: string[], name: string): string {
  const head = new RegExp(`^[ \\t]*${pattern(name)}\\([^)]*\\) \\{`, 'm');
  for (const body of bodies) {
    const found = head.exec(body);
    if (found) return balancedAt(body, found.index + found[0].length - 1);
  }
  return '';
}

/** How often `code` gives `field` a value. */
const givesTo = (field: string, code: string): number =>
  code.match(new RegExp(`\\bthis\\.${pattern(field)} = `, 'g'))?.length ?? 0;

/** How often the class gives a value to `field`, declared without one; 0 for any other field. */
function givenIn(declared: Declared, field: string): number {
  const body = declared.bodies.join('\n');
  const bare = new RegExp(`^[ \\t]*${pattern(field)};$`, 'm').test(body);
  return bare ? givesTo(field, body) : 0;
}

/** Whether `code`, of the class, alone gives `field` a value: a field declared without one. */
function onlyIn(declared: Declared, field: string, code: string): boolean {
  const all = givenIn(declared, field);
  return all > 0 && givesTo(field, code) === all;
}

/** The input whose setter alone gives `field` a value, as `onlyIn` asks. Null for any other field. */
function setterOf(declared: Declared, field: string): string | null {
  const all = givenIn(declared, field);
  if (all === 0) return null;
  const sets = (name: string): boolean =>
    givesTo(field, methodOf(declared.bodies, `set ${name}`)) === all;
  return declared.inputs.find(({ name }) => sets(name))?.name ?? null;
}

/** The text of the method `hook`, then of each method of the class it calls. */
function withCalled(declared: Declared, hook: string): string[] {
  const start = methodOf(declared.bodies, hook);
  const called = Array.from(start.matchAll(/\bthis\.([\w$]+)\(/g), ([, name = '']) => name);
  return [start, ...[...new Set(called)].map((name) => methodOf(declared.bodies, name))];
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
    for (const method of withCalled(declared, hook)) {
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
 * An input as a template or a class reads it: a field, or a signal that is called. A word of a
 * longer name (`wd-node-box`) is none.
 */
const readOf = (name: string): string => `${pattern(name)}(?![\\w$-])(?:\\(\\))?`;

/**
 * Each read of the input `name` as the class draws: in its template and host bindings, and in the
 * expression of each member read there that only returns. The input handed on whole, to another
 * part's input or as a member of an object (`{ $implicit: name }`), is read by who takes it, and a
 * key or a bound attribute of its name reads nothing: none is a read here.
 */
function drawnReads(declared: Declared, name: string): Chain[] {
  const view = [declared.template ?? '', ...Object.values(declared.host.properties)].join('\n');
  const named = new Set([...view.matchAll(/(?<![\w$.])[\w$]+/g)].map(([one]) => one));
  const code = [...named].flatMap((one) => declared.returns[one]?.expression ?? []).join('\n');
  const read = readOf(name);
  const handed = new RegExp(
    `(?<=\\[(?!ngIf\\])[\\w$.]+\\]="|[{,]\\s*[\\w$]+: )${read}!?(?=["},]|\\s*\\})|(?<=[{,;]\\s*)${pattern(name)}(?=: )|(?<=[[(])${pattern(name)}(?=[)\\]]+=")`,
    'g',
  );
  const own = view.replace(handed, () => '');
  return [...chainsOf(own, `(?<![\\w$.-])${read}`), ...chainsOf(code, `\\bthis\\.${read}`)];
}

/** `method` without the functions it makes, which run later. */
function runNow(method: string): string {
  let text = method;
  for (let at = text.indexOf('=> {'); at !== -1; at = text.indexOf('=> {', at + 1))
    text = text.slice(0, at + 2) + text.slice(at + 3 + balancedAt(text, at + 3).length);
  return text.replace(/=> .*/g, () => '=>');
}

/**
 * The code the class runs as it starts, whatever it is given: each start hook but the one of its
 * changes, and each method of the class one calls, that one's calls too.
 */
function startCode(declared: Declared): string {
  const run = new Set(STARTS.filter((hook) => hook !== 'ngOnChanges'));
  const code: string[] = [];
  for (const method of run) {
    const text = runNow(methodOf(declared.bodies, method));
    code.push(text);
    for (const [, called = ''] of text.matchAll(/\bthis\.([\w$]+)\(/g)) run.add(called);
  }
  return code.join('\n');
}

/** An element of a template: its tag, and its attributes. */
const ELEMENT = /<([\w-]+)((?:\s+[^\s"=<>]+(?:="[^"]*")?)*)/g;

/** One alternative of a selector made of a tag and attributes by name: `li[wdItem]`. */
const ALTERNATIVE = /^([\w-]*)((?:\[[\w-]+\])*)$/;

/**
 * Each element of the template of `declared`: its attributes' text, and those of `all` it makes,
 * the ones whose selector takes it by its tag and the names of its attributes.
 */
export function partsWritten(
  declared: Declared,
  all: readonly Declared[],
): { attributes: string; parts: Declared[] }[] {
  const asked = all.flatMap((one) =>
    one.selector.split(',').flatMap((each) => {
      const [whole = '', tag = '', names = ''] = ALTERNATIVE.exec(each.trim()) ?? [];
      return whole === '' ? [] : [{ one, tag, names: names.split(/[[\]]+/).filter(Boolean) }];
    }),
  );
  return [...(declared.template ?? '').matchAll(ELEMENT)].map(([, tag = '', attributes = '']) => {
    const bare = attributes.replace(/"[^"]*"/g, () => '');
    const written = new Set(bare.match(/[\w-]+/g));
    const parts = asked.filter(
      (each) => ['', tag].includes(each.tag) && each.names.every((name) => written.has(name)),
    );
    return { attributes, parts: parts.map(({ one }) => one) };
  });
}

/**
 * The object a part of the class's template reads the input `name` through, handed on whole to an
 * input of that part (`[row]="name"`): the first part's that does (`objectsOf`). Undefined when
 * none does.
 */
function handedObject(
  declared: Declared,
  name: string,
  all: readonly Declared[],
): string | undefined {
  const bound = new RegExp(`\\[([\\w$]+)\\]="${readOf(name)}!?"`, 'g');
  if ((declared.template ?? '').search(bound) === -1) return undefined;
  const others = all.filter((one) => one.className !== declared.className);
  for (const { attributes, parts } of partsWritten(declared, others)) {
    const sources = Array.from(attributes.matchAll(bound), ([, source = '']) => source);
    for (const part of parts) {
      const inputs = part.inputs.filter((input) => sources.includes(input.source));
      const [object] = Object.values(objectsOf({ ...part, inputs }, others));
      if (object !== undefined) return object;
    }
  }
  return undefined;
}

/**
 * Each input the class reads through as an object of objects as it draws, with that object, when
 * what it holds otherwise throws on those reads: the empty text the framework gives it for the
 * selector's attribute of its public name (`[wdRow]`), read two members deep; nothing, read a
 * member deep outright, there or as the class starts (`startCode`), or by a part its template
 * hands it to (`handedObject`, of `all`). A read whose holder is read on its own (tested) throws on
 * neither. The object holds every member of each read but its last.
 */
export function objectsOf(declared: Declared, all: readonly Declared[]): Record<string, string> {
  const code = declared.bodies.join('\n');
  return Object.fromEntries(
    declared.inputs.flatMap((input): [string, string][] => {
      const drawn = drawnReads(declared, input.name);
      const tested = (reads: Chain[], holder: string[]): boolean =>
        reads.some(({ members }) => members.join('.') === holder.join('.'));
      const through = (reads: Chain[]): [string, string][] => [
        [input.name, objectOf(reads.map(({ members }) => members.slice(0, -1)))],
      ];
      const named = new RegExp(`\\[${pattern(input.source)}\\]`).test(declared.selector);
      const text = ({ members }: Chain): boolean =>
        members.length > 1 && !tested(drawn, members.slice(0, 1));
      if (named && drawn.some(text)) return through(drawn);
      const empty =
        new RegExp(`^[ \\t]*${pattern(input.name)}${NOTHING}`, 'm').test(code) &&
        !new RegExp(`\\bthis\\.${pattern(input.name)} = `).test(code);
      if (!empty || tested(drawn, [])) return [];
      const started = chainsOf(startCode(declared), `\\bthis\\.${readOf(input.name)}`);
      const reads = tested(started, []) ? drawn : [...drawn, ...started];
      if (reads.some(({ members, outright }) => outright && members.length > 0))
        return through(reads);
      const object = tested(started, []) ? undefined : handedObject(declared, input.name, all);
      return object === undefined ? [] : [[input.name, object]];
    }),
  );
}

/**
 * The first input that starts with a literal, given that literal, when the class draws through a
 * field only its hook of changes fills, itself or in a method it calls: the framework runs that
 * hook only once an input is bound. The field is read through outright, there or by a part the
 * template hands it to (`handedObject`, of `all`). Empty for any other class.
 */
export function changedOf(declared: Declared, all: readonly Declared[]): Record<string, string> {
  const code = withCalled(declared, 'ngOnChanges').join('\n');
  const started = startCode(declared);
  const through = (field: string): boolean => {
    const reads = drawnReads(declared, field);
    if (reads.some(({ members }) => members.length === 0)) return false;
    return (
      reads.some(({ outright }) => outright) || handedObject(declared, field, all) !== undefined
    );
  };
  const unfilled = [...code.matchAll(/\bthis\.([\w$]+) = /g)].some(
    ([assigned, field = '']) =>
      onlyIn(declared, field, code) && !started.includes(assigned) && through(field),
  );
  if (!unfilled) return {};
  for (const { name, initial } of declared.inputs)
    if (initial !== null && (/^(?:true|false)$/.test(initial) || LITERAL.test(initial)))
      return { [name]: initial.replaceAll('"', () => "'") };
  return {};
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
      const value = simplest(held);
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
    const value = type === null ? null : simplest(type);
    if (value !== null) return { [name]: value };
  }
  return {};
}
