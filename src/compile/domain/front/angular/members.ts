// A class of a compiled package read as text: what each member is when the component stands alone
// (rules 1, 2, 4, 7, 8 and 9), and an open member's definition. Machine-written code has one shape:
// members two spaces in, the constructor's statements four, one statement a line.

import { HOST_TAG } from '../../ir.ts';

/** What a class gives a template to read, by member name, each as written. */
export type ClassMembers = {
  /** Fields that start with a literal and are never assigned again. */
  constants: Record<string, string>;
  /** Fields another line assigns: their value at rest. */
  states: Record<string, string>;
  /**
   * Getters and methods without parameters whose body only returns, and fields set once from what
   * is known: the expression they give. `call` is false for a getter and a field.
   */
  returns: Record<string, { expression: string; call: boolean }>;
};

/** An open member's definition is cut at this many lines. */
const DEFINITION_LINES = 40;

const WHOLE_LITERAL = /^(?:true|false|null|-?\d+(?:\.\d+)?|'[^']*'|"[^"]*")$/;
/** Rule 1: an optional inject stands alone as `null`. */
const OPTIONAL_INJECT = /^inject\([\w$.]+, \{ optional: true \}\)$/;

/** A name of the package as a pattern that matches it as it is. */
export const pattern = (name: string): string => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The text of a balanced `{…}` that starts at `at`, skipping string literals. */
export function balancedAt(text: string, at: number): string {
  let depth = 0;
  for (let i = at; i < text.length; i += 1) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') {
      i += 1;
      while (i < text.length && text[i] !== c) i += text[i] === '\\' ? 2 : 1;
      continue;
    }
    if (c === '{') depth += 1;
    else if (c === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(at, i + 1);
    }
  }
  return '';
}

/** The literal a class field starts with, as written; null when it has none or is no literal. */
export function initialOf(body: string, name: string): string | null {
  const found = new RegExp(`^\\s{2}${pattern(name)} = ([^;\\n]+);$`, 'm').exec(body);
  const text = found?.[1]?.trim() ?? '';
  const signal = /^(?:input|model)(?:\.required)?\((.*?)(?:,\s*\{.*)?\)$/.exec(text);
  const value = signal ? (signal[1] ?? '').trim() : text;
  if (WHOLE_LITERAL.test(value)) return value;
  // A field the constructor fills: `this.size = config?.size || 'medium';`. With nothing
  // injected the literal after the last `??` or `||` is what the field starts with. Another
  // method's assignment (a hook that runs after the first draw) does not count.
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

/** What a value is when the component stands alone: a literal, or an optional inject's `null`. */
function standaloneOf(value: string): string | null {
  const text = value.replace(/\s+/g, ' ').trim();
  if (WHOLE_LITERAL.test(text)) return text;
  return OPTIONAL_INJECT.test(text) ? 'null' : null;
}

/**
 * The constructor's own locals whose value standing alone is known, as literal text
 * (`const group = inject(GROUP_TOKEN, { optional: true });` is `null`). Only a statement of the
 * constructor's body counts, never one inside a branch or a callback.
 */
function localsOf(ctorBody: string): Map<string, string> {
  const found = new Map<string, string>();
  for (const [, name, value] of ctorBody.matchAll(/^ {4}const ([\w$]+) = ([\s\S]*?);$/gm)) {
    const known = value === undefined ? null : standaloneOf(value);
    if (name !== undefined && known !== null) found.set(name, known);
  }
  return found;
}

/** `text` with each known local read in it written as its literal. */
const withLocals = (text: string, locals: ReadonlyMap<string, string>): string =>
  text.replace(/(?<![\w$.])[A-Za-z_$][\w$]*/g, (word) => locals.get(word) ?? word);

/** True when `text` reads no name: only literals, members of them and operators are left. */
const closed = (text: string): boolean => !readsOther(text, ['true', 'false', 'null']);

/** The class's constructor body, and the class without it; '' when it has none. */
function constructorOf(body: string): { ctorBody: string; outside: string } {
  const start = body.search(/^ {2}constructor\(/m);
  const ctorBody = start === -1 ? '' : balancedAt(body, body.indexOf('{', start));
  return { ctorBody, outside: ctorBody === '' ? body : body.replace(ctorBody, '') };
}

const assignedIn = (text: string, name: string): boolean =>
  new RegExp(`this\\.${pattern(name)}\\s*(?:=(?!=)|\\+\\+|--|[-+*/|&?]+=)`).test(text);

/**
 * Each field whose value at rest is known: a literal or a standalone value (`_size = 'medium';`),
 * set again in the constructor only to the same known value. One no other line assigns is a
 * constant (rule 1). One another line assigns is state (rule 4): it is drawn at rest with that
 * value, and how it changes is left open. A signal starts at its first argument (rule 8). A field
 * its class never sets, and no query fills, is set by another class: standing alone it is unset
 * (rule 9).
 */
function restOf(body: string, queried: ReadonlySet<string>): Omit<ClassMembers, 'returns'> {
  const constants: Record<string, string> = {};
  const states: Record<string, string> = {};
  const { ctorBody, outside } = constructorOf(body);
  const locals = localsOf(ctorBody);
  for (const [, name, initial] of body.matchAll(/^ {2}([\w$]+)(?: = ([\s\S]*?))?;$/gm)) {
    if (name === undefined || name === 'constructor' || queried.has(name)) continue;
    const signal =
      initial === undefined ? undefined : /^signal\(([^,()]+)[,)]/.exec(initial.trim())?.[1];
    if (signal !== undefined) {
      const rest = standaloneOf(signal);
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
    ].map(standaloneOf);
    const [first] = values;
    if (first === undefined || first === null) continue;
    if (!values.every((value) => value === first)) continue;
    if (assignedIn(outside, name)) states[name] = first;
    else constants[name] = first;
  }
  return { constants, states };
}

/**
 * Rule 7: a field the constructor's body sets once, with no other line assigning it, to an
 * expression that reads nothing but known locals (`this._inert = parent?.inert ?? false;` with
 * `parent` null): it returns that expression, which the reading works out at rest.
 */
function setOnceOf(body: string): ClassMembers['returns'] {
  const found: ClassMembers['returns'] = {};
  const { ctorBody, outside } = constructorOf(body);
  const locals = localsOf(ctorBody);
  for (const [, name, value] of ctorBody.matchAll(/^ {4}this\.([\w$]+) = ([^;]+);$/gm)) {
    if (name === undefined || value === undefined || assignedIn(outside, name)) continue;
    if (ctorBody.split(`this.${name} =`).length !== 2) continue;
    const expression = withLocals(value, locals);
    if (closed(expression) && standaloneOf(expression) === null)
      found[name] = { expression, call: false };
  }
  return found;
}

/**
 * Rule 2: a field the constructor sets once from its own element's tag and no other line assigns
 * (`this._isAnchor = element.tagName === 'A';`, or `nodeName === 'textarea'` after
 * `const nodeName = element.nodeName.toLowerCase();`): it returns a test of the tag it is drawn
 * with.
 */
function tagTestsOf(body: string): ClassMembers['returns'] {
  const found: ClassMembers['returns'] = {};
  const { ctorBody, outside } = constructorOf(body);
  const lowered = new Set(
    [...ctorBody.matchAll(/const ([\w$]+) = [\w$.]+\.(?:tagName|nodeName)\.toLowerCase\(\);/g)].map(
      ([, local]) => local,
    ),
  );
  const tests = ctorBody.matchAll(
    /this\.([\w$]+) = ([\w$.]+?)(\.toLowerCase\(\))? === '([\w-]+)';/g,
  );
  for (const [, name, read, , tag] of tests) {
    if (name === undefined || read === undefined || tag === undefined) continue;
    if (assignedIn(outside, name) || ctorBody.split(`this.${name} =`).length !== 2) continue;
    if (!/\.(?:tagName|nodeName)$/.test(read) && !lowered.has(read)) continue;
    found[name] = { expression: `${HOST_TAG} === '${tag.toLowerCase()}'`, call: false };
  }
  return found;
}

/** True when `text` reads a name other than `allowed`, a name after a dot, or in a string. */
const readsOther = (text: string, allowed: string[]): boolean =>
  [...text.replace(/'[^']*'|"[^"]*"/g, "''").matchAll(/(?<![\w$.])[A-Za-z_$][\w$]*/g)].some(
    ([word]) => !allowed.includes(word),
  );

/** A local or a global: neither `this` nor a keyword value. */
const readsBareName = (text: string): boolean =>
  readsOther(text, ['this', 'true', 'false', 'null', 'undefined']);

/**
 * `if (a) { return b; } return c;` is `(a) ? (b) : (c)`: a body of such lines only. Anything else
 * (a statement, a loop, a local, a name that is no member such as `Math` or a constant of the
 * module) is not read.
 */
function returnsOf(body: string): ClassMembers['returns'] {
  const found: ClassMembers['returns'] = {};
  const members = body.matchAll(/^ {2}(get )?([\w$]+)\(\) \{\r?\n([\s\S]*?)\r?\n {2}\}$/gm);
  for (const [, getter, name, inner] of members) {
    if (name === undefined || inner === undefined) continue;
    const lines = inner.split('\n').map((line) => line.trim());
    let expression = '';
    let simple = true;
    for (let at = 0; at < lines.length && simple; ) {
      const condition = /^if \((.+)\) \{$/.exec(lines[at] ?? '')?.[1];
      const returned = lines[condition === undefined ? at : at + 1] ?? '';
      const value = /^return ([^;]+);$/.exec(returned)?.[1];
      if (value === undefined || (condition !== undefined && lines[at + 2] !== '}')) simple = false;
      else if (condition === undefined) {
        expression += `(${value})`;
        simple = at === lines.length - 1;
        at += 1;
      } else {
        expression += `(${condition}) ? (${value}) : `;
        at += 3;
      }
    }
    if (simple && expression !== '' && !expression.endsWith(': ') && !readsBareName(expression))
      found[name] = { expression, call: getter === undefined };
  }
  return found;
}

/** What a class body gives a template to read. `queried` are the fields a query fills. */
export function membersOf(body: string, queried: ReadonlySet<string>): ClassMembers {
  return {
    ...restOf(body, queried),
    returns: { ...returnsOf(body), ...setOnceOf(body), ...tagTestsOf(body) },
  };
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
