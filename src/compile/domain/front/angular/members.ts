// A class of a compiled package read as text: what each member is when the component stands alone
// (rules 1, 2, 4, 7, 8 and 9), and an open member's definition. Machine-written code has one shape:
// members two spaces in, the constructor's statements four, one statement a line.

import { HOST_TAG } from '../../ir.ts';
import { QUOTES, quoteEnd } from '../../string-literal.ts';
import { rootDeclared } from './carry/provided.ts';

/** What a class's module and package give its members to read. */
export type ModuleScope = {
  /** The module's constants that hold a literal, as written. */
  constants: ReadonlyMap<string, string>;
  /** The tokens and classes a root provider gives: an optional inject of one is never empty. */
  provided: ReadonlySet<string>;
  /** The members the module's code writes on an instance it holds (`item.last = true`). */
  written: ReadonlySet<string>;
};

/** What a class gives a template to read, by member name, each as written. */
export type ClassMembers = {
  /** Fields that start with a literal and are never assigned again. */
  constants: Record<string, string>;
  /** Fields another line assigns: their value at rest. */
  states: Record<string, string>;
  /**
   * Getters and methods whose body only returns, fields the class computes as an object, and fields
   * set once from what is known: the expression they give. `call` is false for a getter and a field
   * set once; `params` are a method's parameters, when it takes some. `alone`: the field was set from
   * a local of the constructor, which may hold a part standing around the component: the expression
   * gives what it holds standing alone.
   */
  returns: Record<
    string,
    { expression: string; call: boolean; params?: string[]; alone?: boolean }
  >;
};

/** An open member's definition is cut at this many lines. */
const DEFINITION_LINES = 40;

/** A string's backslash escapes the character after it, never the closing quote it needs. */
const WHOLE_LITERAL = /^(?:true|false|null|-?\d+(?:\.\d+)?|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")$/;
/** Rule 1: an optional inject of a token no root provider gives stands alone as `null`. */
const OPTIONAL_INJECT = /^inject\(([\w$.]+), \{ optional: true \}\)$/;
/** A `/` after one of these opens a regex literal; after a value it divides. */
const BEFORE_REGEX = new Set([...'(,=:[!&|?{;+-*%<>~^', 'return']);

/** A name of the package as a pattern that matches it as it is. */
export const pattern = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The index of the `/` that closes the regex literal opened at `at`; -1 when its line has none. */
function regexEnd(text: string, at: number): number {
  let inClass = false;
  for (let i = at + 1; i < text.length; i += 1) {
    const c = text.charAt(i);
    if (c === '\\') i += 1;
    else if (c === '\n') return -1;
    else if (c === '[') inClass = true;
    else if (c === ']') inClass = false;
    else if (c === '/' && !inClass) return i;
  }
  return -1;
}

/**
 * The text of a balanced `{…}` that starts at `at`; '' when it never closes. A quote or a brace in
 * a string, a comment or a regex literal is no code.
 */
export function balancedAt(text: string, at: number): string {
  let depth = 0;
  /** The last token read: a character, or the word it ends. */
  let last = '';
  for (let i = at; i < text.length; i += 1) {
    const c = text.charAt(i);
    const next = text.charAt(i + 1);
    if (c === '/' && (next === '/' || next === '*')) {
      const close = text.indexOf(next === '/' ? '\n' : '*/', i + 2);
      if (close === -1) return '';
      i = next === '/' ? close : close + 1;
      continue;
    }
    const regex = c === '/' && BEFORE_REGEX.has(last) ? regexEnd(text, i) : -1;
    if (QUOTES.includes(c) || regex !== -1) {
      const close = regex === -1 ? quoteEnd(text, i) : regex;
      if (close === -1) return '';
      i = close;
      last = c;
      continue;
    }
    if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(at, i + 1);
    }
    if (/\s/.test(c)) continue;
    last = /[\w$]/.test(c) && /[\w$]/.test(text.charAt(i - 1)) ? last + c : c;
  }
  return '';
}

/**
 * The literal the field `name` starts with, as written, a constant of the module as its literal;
 * null when it has none or is no literal.
 */
function startOf(
  body: string,
  name: string,
  constants: ReadonlyMap<string, string>,
): string | null {
  // A signal starts at its first argument, whatever options follow, on its line or on their own.
  const found = new RegExp(
    `^\\s{2}${pattern(name)} = (?:(?:input|model)\\(([^,;\\n]+)(?:,.*|\\);)|([^;\\n]+);)$`,
    'm',
  ).exec(body);
  const given = (found?.[1] ?? found?.[2] ?? '').trim();
  const value = constants.get(given) ?? given;
  if (WHOLE_LITERAL.test(value)) return value;
  // A field the constructor or the first hook fills: `this.size = config?.size || 'medium';`.
  // With nothing injected the literal after the last `??` or `||` is what the field starts with.
  // Another method's assignment (a hook that runs after the first draw) does not count.
  const set = new RegExp(`^ {4}this\\.${pattern(name)} = ([^;\\n]+);$`, 'm').exec(
    constructorOf(body).ctorBody,
  );
  const last =
    (set?.[1] ?? '')
      .split(/\?\?|\|\|/)
      .at(-1)
      ?.trim() ?? '';
  return WHOLE_LITERAL.test(last) ? last : null;
}

/**
 * The literal the member `name` starts with. One the class keeps in another field
 * (`get size() { return this._size; }`) starts with what that field starts with.
 */
export function initialOf(
  body: string,
  name: string,
  constants: ReadonlyMap<string, string>,
): string | null {
  const own = startOf(body, name, constants);
  if (own !== null) return own;
  const kept = new RegExp(
    `^ {2}get ${pattern(name)}\\(\\) \\{\\r?\\n {4}return this\\.([\\w$]+);\\r?\\n {2}\\}$`,
    'm',
  ).exec(body)?.[1];
  return kept === undefined ? null : startOf(body, kept, constants);
}

/**
 * What a value is when the component stands alone: a literal, or an optional inject's `null`. An
 * optional inject of what a root provider gives still gives a value: it is not known.
 */
function standaloneOf(value: string, provided: ReadonlySet<string>): string | null {
  const text = value.replace(/\s+/g, ' ').trim();
  if (WHOLE_LITERAL.test(text)) return text;
  const token = OPTIONAL_INJECT.exec(text)?.[1]?.split('.').at(-1);
  return token === undefined || provided.has(token) ? null : 'null';
}

/**
 * The constructor's own locals whose value standing alone is known, as literal text
 * (`const group = inject(GROUP_TOKEN, { optional: true });` is `null`). Only a statement of the
 * constructor's body counts, never one inside a branch or a callback.
 */
function localsOf(ctorBody: string, provided: ReadonlySet<string>): Map<string, string> {
  const found = new Map<string, string>();
  for (const [, name, value] of ctorBody.matchAll(/^ {4}const ([\w$]+) = ([\s\S]*?);$/gm)) {
    const known = value === undefined ? null : standaloneOf(value, provided);
    if (name !== undefined && known !== null) found.set(name, known);
  }
  return found;
}

/** `text` with each known local read in it written as its literal. */
const withLocals = (text: string, locals: ReadonlyMap<string, string>): string =>
  text.replace(/(?<![\w$.])[A-Za-z_$][\w$]*/g, (word) => locals.get(word) ?? word);

/** True when `text` reads no name: only literals, members of them and operators are left. */
const closed = (text: string): boolean => !readsOther(text, ['true', 'false', 'null']);

/** A statement that sets a field, alone on its line at a method's own level. */
const SETS_FIELD = /^ {4}this\.[\w$]+ = [^;\n]+;\r?$/;

/**
 * What runs before the first draw, and the class without it: the constructor's body ('' when it has
 * none), then what the first hook (`ngOnInit`, called once before the first draw) sets at its own
 * level. What the hook sets in a branch or a callback, and any later hook, runs after.
 */
function constructorOf(body: string): { ctorBody: string; outside: string } {
  const start = body.search(/^ {2}constructor\(/m);
  const ctor = start === -1 ? '' : balancedAt(body, body.indexOf('{', start));
  let outside = ctor === '' ? body : body.replace(ctor, '');
  const hook = outside.search(/^ {2}ngOnInit\(\) \{\r?$/m);
  const block = hook === -1 ? '' : balancedAt(outside, outside.indexOf('{', hook));
  const lines = block.split('\n');
  const early = lines.filter((line) => SETS_FIELD.test(line));
  if (early.length > 0)
    outside = outside.replace(block, lines.filter((line) => !SETS_FIELD.test(line)).join('\n'));
  return { ctorBody: [ctor, ...early].join('\n'), outside };
}

const assignedIn = (text: string, name: string): boolean =>
  new RegExp(`this\\.${pattern(name)}\\s*(?:=(?!=)|\\+\\+|--|[-+*/|&?]+=)`).test(text);

/**
 * Each field whose value at rest is known: a literal or a standalone value (`_size = 'medium';`),
 * set again before the first draw only to the same known value. One no other line assigns is a
 * constant (rule 1). One another line assigns, or its module writes on an instance it holds, is
 * state (rule 4): it is drawn at rest with that value, and how it changes is left open. A signal starts at its first argument (rule 8). A field
 * its class never sets, and no query fills, is set by another class: standing alone it is unset
 * (rule 9).
 */
function restOf(
  body: string,
  queried: ReadonlySet<string>,
  { provided, written }: ModuleScope,
): Omit<ClassMembers, 'returns'> {
  const constants: Record<string, string> = {};
  const states: Record<string, string> = {};
  const { ctorBody, outside } = constructorOf(body);
  const locals = localsOf(ctorBody, provided);
  for (const [, name, initial] of body.matchAll(/^ {2}([\w$]+)(?: = ([\s\S]*?))?;$/gm)) {
    if (name === undefined || name === 'constructor' || queried.has(name)) continue;
    const signal =
      initial === undefined ? undefined : /^signal\(([^,()]+)[,)]/.exec(initial.trim())?.[1];
    if (signal !== undefined) {
      const rest = standaloneOf(signal, provided);
      if (rest !== null) states[name] = rest;
      continue;
    }
    if (initial === undefined && !assignedIn(body, name)) {
      states[name] = 'null';
      continue;
    }
    const set = new RegExp(`this\\.${pattern(name)} = ([^;]+);`, 'g');
    const values = [
      ...(initial === undefined ? [] : [initial]),
      ...[...ctorBody.matchAll(set)].map(([, value]) => withLocals(value ?? '', locals)),
    ].map((value) => standaloneOf(value, provided));
    const [first] = values;
    if (first === undefined || first === null) continue;
    if (!values.every((value) => value === first)) continue;
    if (assignedIn(outside, name) || written.has(name)) states[name] = first;
    else constants[name] = first;
  }
  return { constants, states };
}

/**
 * Rule 7: a field set once before the first draw, with no other line assigning it, to an
 * expression that reads nothing but known locals (`this._inert = parent?.inert ?? false;` with
 * `parent` null): it returns that expression, which the reading works out at rest.
 */
function setOnceOf(body: string, provided: ReadonlySet<string>): ClassMembers['returns'] {
  const found: ClassMembers['returns'] = {};
  const { ctorBody, outside } = constructorOf(body);
  const locals = localsOf(ctorBody, provided);
  for (const [, name, value] of ctorBody.matchAll(/^ {4}this\.([\w$]+) = ([^;]+);$/gm)) {
    if (name === undefined || value === undefined || assignedIn(outside, name)) continue;
    if (ctorBody.split(`this.${name} =`).length !== 2) continue;
    const expression = withLocals(value, locals);
    if (closed(expression) && standaloneOf(expression, provided) === null)
      found[name] = { expression, call: false, alone: expression !== value };
  }
  return found;
}

/** The name an expression asks by whether the element holds an attribute at rest: `$has('x')`. */
export const HOST_HAS = '$has';

/** The reads of the element's tag a class makes before the first draw. */
type TagReads = {
  /** Locals that hold the tag in lower case. */
  lowered: ReadonlySet<string>;
  /** `this.<field>` for each field that injects the tag. */
  injected: ReadonlySet<string>;
};

/**
 * One part of a rule-2 test, as a test of the tag the element is drawn with; null when it is none.
 * A tag read compared with a literal (`element.tagName === 'A'`), or, read in lower case, with a
 * member (`this._tag.toLowerCase() === this.plainName`); or an attribute asked
 * (`element.hasAttribute('x')`).
 */
function testOf(part: string, reads: TagReads): string | null {
  const asked = /^[\w$.]+\.hasAttribute\(('[\w-]+'|this\.[\w$]+)\)$/.exec(part)?.[1];
  if (asked !== undefined) return `${HOST_HAS}(${asked})`;
  const compared = /^([\w$.]+?)(\.toLowerCase\(\))? === ('[\w-]+'|this\.[\w$]+)$/.exec(part);
  if (compared === null) return null;
  const [, read = '', lower, than = ''] = compared;
  const tag =
    /\.(?:tagName|nodeName)$/.test(read) || reads.lowered.has(read) || reads.injected.has(read);
  if (!tag) return null;
  if (than.startsWith("'")) return `${HOST_TAG} === ${than.toLowerCase()}`;
  return lower !== undefined || reads.lowered.has(read) ? `${HOST_TAG} === ${than}` : null;
}

/**
 * Rule 2: a field set once before the first draw from its own element and no other line assigns,
 * to one test of its tag or an attribute or to several joined by `||`
 * (`this._isAnchor = element.tagName === 'A';`, `nodeName === 'textarea'` after
 * `const nodeName = element.nodeName.toLowerCase();`, `el.hasAttribute(this.plainName) || …`): it
 * returns that test of the element it is drawn as.
 */
function tagTestsOf(body: string): ClassMembers['returns'] {
  const found: ClassMembers['returns'] = {};
  const { ctorBody, outside } = constructorOf(body);
  const reads: TagReads = {
    lowered: new Set(
      [
        ...ctorBody.matchAll(/const ([\w$]+) = [\w$.]+\.(?:tagName|nodeName)\.toLowerCase\(\);/g),
      ].map(([, local = '']) => local),
    ),
    injected: new Set(
      [...body.matchAll(/^ {2}([\w$]+) = inject\((?:[\w$]+\.)?HOST_TAG_NAME\);\r?$/gm)].map(
        ([, field = '']) => `this.${field}`,
      ),
    ),
  };
  for (const [, name, value] of ctorBody.matchAll(/this\.([\w$]+) = ([^;\n]+);/g)) {
    if (name === undefined || value === undefined) continue;
    if (assignedIn(outside, name) || ctorBody.split(`this.${name} =`).length !== 2) continue;
    const tests = value.split(' || ').map((part) => testOf(part.trim(), reads));
    if (tests.every((test) => test !== null))
      found[name] = { expression: tests.join(' || '), call: false };
  }
  return found;
}

/** `text` without what its strings hold: a backtick string keeps only its substitutions. */
const codeOf = (text: string): string =>
  text.replace(/'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`/g, (piece) =>
    piece.startsWith('`')
      ? [...piece.matchAll(/\$\{([^}]*)\}/g)].map(([, inner]) => inner).join(' ')
      : "''",
  );

/** True when `text` reads a name other than `allowed`, a name after a dot, or in a string. */
const readsOther = (text: string, allowed: string[]): boolean =>
  [...codeOf(text).matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*/g)].some(
    ([word]) => !allowed.includes(word),
  );

/** A value or a function of `Math` that gives the same for the same arguments: all but one. */
export const pureMath = (member: string): boolean =>
  Object.hasOwn(Math, member) && member !== 'random';

/**
 * A local or a global: neither `this`, a keyword value, one of `params`, nor a pure member of
 * `Math`. The key an object writes (`{ key: value }`) reads nothing.
 */
function readsBareName(text: string, params: string[]): boolean {
  const code = codeOf(text).replace(/([{,]\s*)[\w$]+\s*:/g, (_key, before: string) => before);
  return (
    readsOther(code, ['this', 'true', 'false', 'null', 'undefined', 'Math', ...params]) ||
    [...code.matchAll(/(?<![\w$.])Math(?:\.([\w$]+))?/g)].some(
      ([, member]) => member === undefined || !pureMath(member),
    )
  );
}

/** `if (a) { return b; } return c;` as `(a) ? (b) : (c)`: '' unless the body is such lines only. */
function linesReturned(inner: string): string {
  const lines = inner.split('\n').map((line) => line.trim());
  let expression = '';
  for (let at = 0; at < lines.length; ) {
    const condition = /^if \((.+)\) \{$/.exec(lines[at] ?? '')?.[1];
    const returned = lines[condition === undefined ? at : at + 1] ?? '';
    const value = /^return ([^;]+);$/.exec(returned)?.[1];
    if (value === undefined || (condition !== undefined && lines[at + 2] !== '}')) return '';
    if (condition === undefined) return at === lines.length - 1 ? `${expression}(${value})` : '';
    expression += `(${condition}) ? (${value}) : `;
    at += 3;
  }
  return expression;
}

/**
 * What a member returns: a body of `if (a) { return b; } return c;` lines only, or of one
 * `return { … };` over any lines, each constant of the module it reads written as its literal; a
 * method's parameters are kept, which a call's arguments stand for. A field the class computes as
 * an object (`name = computed(() => ({ … }), …);`) returns that object. Anything else (a
 * statement, a loop, a local, a name that is no member, a constant that is no literal, a member of
 * `Math` that changes) is not read.
 */
function returnsOf(body: string, constants: ReadonlyMap<string, string>): ClassMembers['returns'] {
  const found: ClassMembers['returns'] = {};
  const members = body.matchAll(
    /^ {2}(get )?([\w$]+)\(((?:[\w$]+(?:, [\w$]+)*)?)\) \{\r?\n([\s\S]*?)\r?\n {2}\}$/gm,
  );
  for (const [, getter, name, list = '', inner] of members) {
    if (name === undefined || inner === undefined) continue;
    const params = list === '' ? [] : list.split(', ');
    const whole = inner.trim();
    const object = whole.startsWith('return {') ? balancedAt(whole, 'return '.length) : '';
    const returned = object !== '' && whole === `return ${object};` ? object : linesReturned(inner);
    const known = withLocals(returned, constants);
    if (known !== '' && !known.endsWith(': ') && !readsBareName(known, params))
      found[name] = {
        expression: known,
        call: getter === undefined,
        ...(params.length > 0 ? { params } : {}),
      };
  }
  for (const head of body.matchAll(/^ {2}([\w$]+) = computed\(\(\) => \(\{/gm)) {
    const at = (head.index ?? 0) + head[0].length - 1;
    const object = balancedAt(body, at);
    const known = withLocals(object, constants);
    const only = object !== '' && body.charAt(at + object.length) === ')';
    if (head[1] !== undefined && only && !readsBareName(known, []))
      found[head[1]] = { expression: known, call: true };
  }
  return found;
}

/** What a class body gives a template to read. `queried` are the fields a query fills. */
export function membersOf(
  body: string,
  queried: ReadonlySet<string>,
  scope: ModuleScope,
): ClassMembers {
  return {
    ...restOf(body, queried, scope),
    returns: {
      ...returnsOf(body, scope.constants),
      ...setOnceOf(body, scope.provided),
      ...tagTestsOf(body),
    },
  };
}

/** A module's constants that hold a literal: `const STEP = 4;`, as written. */
export function constantsOf(text: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [, name, value] of text.matchAll(/^const ([\w$]+) = ([^;\n]+);$/gm))
    if (name !== undefined && value !== undefined && WHOLE_LITERAL.test(value))
      found.set(name, value);
  return found;
}

/**
 * The tokens and classes a root provider gives, in `modules`: a token made with
 * `providedIn: 'root'` in its options, and a class whose declaration as one others inject says the
 * root provides it (`rootDeclared`).
 */
export function providedOf(modules: readonly string[]): Set<string> {
  const found = new Set<string>();
  const root = /\bprovidedIn: ['"]root['"]/;
  /** The options object whose `{` ends `match`. */
  const options = (text: string, match: RegExpMatchArray): string =>
    balancedAt(text, (match.index ?? 0) + match[0].length - 1);
  for (const text of modules) {
    const tokens = /^const ([\w$]+) = new (?:[\w$]+\.)?InjectionToken\([^,)]*, \{/gm;
    for (const token of text.matchAll(tokens)) {
      const name = token[1];
      if (name !== undefined && root.test(options(text, token))) found.add(name);
    }
    for (const made of text.matchAll(/ɵɵngDeclare(?:Injectable|Service)\(\{/g)) {
      const given = options(text, made);
      const type = /\btype: ([\w$]+)/.exec(given)?.[1];
      if (type !== undefined && rootDeclared(made[0] + given)) found.add(type);
    }
  }
  return found;
}

/** A member's text as written in a class body: a method, a getter or a field; null when none. */
function memberText(body: string, name: string): string | null {
  const head = new RegExp(
    `^ {2}(?:static |async |get |set )*${pattern(name)}\\(.*\\) \\{$`,
    'm',
  ).exec(body);
  if (head !== null) {
    const open = head.index + head[0].length - 1;
    return body.slice(head.index, open) + balancedAt(body, open);
  }
  return new RegExp(`^ {2}${pattern(name)}(?: = [\\s\\S]*?)?;$`, 'm').exec(body)?.[0] ?? null;
}

/**
 * The definition of the member `name` in the first of `bodies` that has it (a class, then its
 * bases): its text without the class's indent, cut at 40 lines. Null when no body defines it.
 */
export function definitionOf(bodies: readonly string[], name: string): string | null {
  if (!/^[\w$]+$/.test(name)) return null;
  for (const body of bodies) {
    const text = memberText(body, name);
    if (text === null) continue;
    return text
      .split('\n')
      .slice(0, DEFINITION_LINES)
      .map((line) => line.replace(/^ {2}/, ''))
      .join('\n');
  }
  return null;
}
