// A class of a package's script as a copy carries it (`carry.ts`): what the framework's compiler
// added for itself is left out, a field whose first value fails is left to the runtime to lose,
// and its constructor and the hooks the framework calls as it starts, changes and ends run one
// statement at a time, so a statement that fails loses only what it may set on the instance.

import type { IrComponent } from '../../../ir.ts';
import { inputsAsked, inputsRead } from '../../../ir-walk.ts';
import { HOOKS, STARTS } from './framework.ts';
import type { Module } from './module.ts';
import { closing, ID, listed, pieces, type Span } from './script.ts';

/** The hooks the framework calls: each runs one statement at a time. */
const STEPPED_HOOKS = new Set([HOOKS.changes, ...HOOKS.start, ...HOOKS.shown, HOOKS.end]);

/** One member of a class's body. */
export type Member = {
  name: string;
  kind: 'method' | 'get' | 'set' | 'field' | 'block' | 'other';
  isStatic: boolean;
  span: Span;
  /** For a field with a first value: where the value starts, after its `=`; else -1. */
  value: number;
};

/** A class's masked code (`masked`) and its members. */
export type Shaped = { code: string; members: Member[]; body: Span };

const STATIC = /^static(?![\p{ID_Continue}$])(?!\s*[=;(])\s*/u;
const HEAD = new RegExp(
  String.raw`^(?:(async|get|set)\s+(?![=;(]))?\*?\s*(#?${ID})\s*([=;(]|$)`,
  'u',
);

function memberAt(code: string, span: Span): Member {
  const text = code.slice(span.start, span.end);
  const staticHead = STATIC.exec(text)?.[0] ?? '';
  const rest = text.slice(staticHead.length);
  const isStatic = staticHead !== '';
  if (isStatic && rest.startsWith('{'))
    return { name: '', kind: 'block', isStatic, span, value: -1 };
  const head = HEAD.exec(rest);
  if (head === null) return { name: '', kind: 'other', isStatic, span, value: -1 };
  const [whole, prefix, name = '', mark] = head;
  if (mark === '(') {
    const kind = prefix === 'get' || prefix === 'set' ? prefix : 'method';
    return { name, kind, isStatic, span, value: -1 };
  }
  const value = mark === '=' ? span.start + staticHead.length + whole.length : -1;
  return { name, kind: 'field', isStatic, span, value };
}

/** A class's masked code read for its body and members. */
export function shapeOf(code: string): Shaped {
  let depth = 0;
  let open = -1;
  for (let at = 0; at < code.length && open < 0; at += 1) {
    const c = code[at];
    if (c === '(' || c === '[') depth += 1;
    else if (c === ')' || c === ']') depth -= 1;
    else if (c === '{' && depth === 0) open = at;
  }
  const close = open < 0 ? -1 : closing(code, open);
  if (close < 0) return { code, members: [], body: { start: 0, end: 0 } };
  const members = pieces(code, open + 1, close).map((span) => memberAt(code, span));
  return { code, members, body: { start: open + 1, end: close } };
}

/**
 * The masked code of the member `name` of the first class of `chain` (a class, then each it
 * extends) that defines it as one of `kinds`; undefined when none does.
 */
export function definitionIn(
  chain: Shaped[],
  name: string,
  kinds: Member['kind'][],
): string | undefined {
  for (const { code, members } of chain) {
    const found = members.find(
      (one) => one.name === name && !one.isStatic && kinds.includes(one.kind),
    );
    if (found !== undefined) return code.slice(found.span.start, found.span.end);
  }
  return undefined;
}

const ASSIGNED = new RegExp(
  String.raw`\bthis\s*\.\s*(${ID})\s*(?:(?:\*\*|<<|>>>?|&&|\|\||\?\?|[-+*/%&|^])?=(?![=>])|\+\+|--)`,
  'gu',
);
const STEPPED = new RegExp(String.raw`(?:\+\+|--)\s*this\s*\.\s*(${ID})`, 'gu');
/** A member changed in place: a signal set, or a list or a set changed. */
const CHANGED = new RegExp(
  String.raw`\bthis\s*\.\s*(${ID})\s*\.\s*(?:set|update|push|pop|shift|unshift|splice|sort|reverse|fill|clear|delete|add)\s*\(`,
  'gu',
);
const CALLED = new RegExp(String.raw`\b(?:this|super)\s*\.\s*(${ID})\s*\(`, 'gu');

/**
 * What a piece of a class's code may set on its instance: each member it assigns or changes in
 * place, and what each method it calls and each setter it assigns may set, however deep, wherever
 * in the piece (a callback's too). More than it sets is safe: a member lost is drawn as measured.
 */
export function effectsIn(code: string, chain: Shaped[]): string[] {
  const found = new Set<string>();
  const seen = new Set<string>();
  const follow = (name: string, kind: 'method' | 'set'): void => {
    if (seen.has(`${kind} ${name}`)) return;
    seen.add(`${kind} ${name}`);
    const body = definitionIn(chain, name, [kind]);
    if (body !== undefined) visit(body);
  };
  const visit = (part: string): void => {
    for (const [, name = ''] of part.matchAll(ASSIGNED)) {
      found.add(name);
      follow(name, 'set');
    }
    for (const [, name = ''] of part.matchAll(STEPPED)) found.add(name);
    for (const [, name = ''] of part.matchAll(CHANGED)) found.add(name);
    for (const [, name = ''] of part.matchAll(CALLED)) follow(name, 'method');
  };
  visit(code);
  return [...found].sort();
}

/** A member written on an instance other than the code's own: `a.b = …`, not `this.b = …`. */
const WRITTEN = new RegExp(String.raw`(?<!\bthis\s*)\.\s*(${ID})\s*=(?![=>])`, 'gu');
/** A name in quotes with a value after it, as code gives what it writes by a computed key. */
const WRITTEN_BY_NAME = new RegExp(String.raw`[([]\s*(["'])(${ID})\1\s*,`, 'gu');

/**
 * Each member `code` writes on an instance it holds, not on its own: plainly, or by its name
 * (`panel.set('wide', value)`, `['wide', () => value]`).
 */
export const writtenOn = (code: string): string[] => [
  ...[...code.matchAll(WRITTEN)].map(([, name = '']) => name),
  ...[...code.matchAll(WRITTEN_BY_NAME)].map(([, , name = '']) => name),
];

/**
 * Each field the classes of `modules` write on an instance they hold, not on their own: the way a
 * part writes its parent's field or a trigger its panel's. Such a field is filled by code.
 */
export function writtenIn(modules: Module[]): Set<string> {
  return new Set(
    modules.flatMap((module) =>
      [...module.declared.values()]
        .filter((one) => one.kind === 'class')
        .flatMap((one) => writtenOn(one.text)),
    ),
  );
}

const UNBOUND = String.raw`(?<![\p{ID_Continue}$.])`;
/** A class keeps an instance of it in a static member of its own: `Class.member = this`. */
const KEEPS = new RegExp(String.raw`${UNBOUND}(${ID})\s*\.\s*(${ID})\s*=\s*this\b`, 'gu');
/** A member written on what a class keeps in a static member: `Class.member.name = …`. */
const ON_KEPT = new RegExp(
  String.raw`${UNBOUND}(${ID})\s*\.\s*(${ID})\s*\.\s*(${ID})\s*=(?![=>])`,
  'gu',
);

/**
 * The member the class `name` of `module` takes the item it is drawn for in: the class keeps the
 * instance of it made last in a static member (its own code writes `this` there), and code of the
 * module writes that member on the one kept, as a parent does right after it makes the view of a
 * part for an item of its list. Undefined when no code does.
 */
export function itemOf(module: Module, name: string): string | undefined {
  const own = module.declared.get(name)?.code ?? '';
  const keeps = new Set(
    [...own.matchAll(KEEPS)].flatMap(([, on, member = '']) => (on === name ? [member] : [])),
  );
  if (keeps.size === 0) return undefined;
  for (const { code } of module.declared.values())
    for (const [, on, kept = '', member] of code.matchAll(ON_KEPT))
      if (on === name && keeps.has(kept)) return member;
  return undefined;
}

const READ_ON_THIS = new RegExp(String.raw`\bthis\s*\.\s*(${ID})`, 'gu');

/**
 * Each member a piece of a class's code reads on its instance, through the methods it calls and
 * the getters it reads, however far.
 */
export function readsIn(code: string, chain: Shaped[]): Set<string> {
  const found = new Set<string>();
  const visit = (part: string): void => {
    for (const [, name = ''] of part.matchAll(READ_ON_THIS)) {
      if (found.has(name)) continue;
      found.add(name);
      const body = definitionIn(chain, name, ['method', 'get']);
      if (body !== undefined) visit(body);
    }
  };
  visit(code);
  return found;
}

/** A first value that is a list with nothing in it, a field's own or a signal input's. */
const EMPTY_LIST = /^\s*(?:input\s*\(\s*)?\[\s*\]/u;

/**
 * A field whose first value code makes: a call, a new object, a function or what another member
 * holds. A signal input is read by the value it is given first.
 */
const MADE_FIRST =
  /^[^=]*=\s*(?:(?:input|model)\s*\(\s*)?(?!(?:input|model)\b)(?:new\b|this\b|[\w$.]+\s*(?:\(|=>)|\([^)]*\)\s*=>)/u;

/**
 * Which inputs the view of `component` reads its class may hold otherwise than they are given: those
 * written after they are given, by the view, or by the classes of `chain`, where any code but the
 * input's own setter sets the member or what its getter reads, however far; those that start at a
 * value the class's code makes (`MADE_FIRST`), as an id it asks for or a function is; and those the view reads a
 * member of that start as an empty list, which has a length where a copy given none holds nothing.
 */
export function inputsHeld(component: IrComponent, chain: Shaped[]): string[] {
  const asked = inputsAsked(component);
  const startsEmpty = (input: string): boolean =>
    chain.some(({ code, members }) =>
      members.some(
        ({ name, isStatic, value, span }) =>
          name === input && !isStatic && value >= 0 && EMPTY_LIST.test(code.slice(value, span.end)),
      ),
    );
  const written = (input: string): boolean => {
    const holds = readsIn(definitionIn(chain, input, ['get']) ?? '', chain).add(input);
    const others = chain.flatMap(({ code, members }) =>
      members
        .filter((one) => !one.isStatic && !(one.kind === 'set' && one.name === input))
        .map((one) => code.slice(one.span.start, one.span.end)),
    );
    return effectsIn(others.join('\n'), chain).some((name) => holds.has(name));
  };
  const made = (input: string): boolean =>
    MADE_FIRST.test(definitionIn(chain, input, ['field']) ?? '');
  return [...inputsRead(component)].flatMap(([name, byView]) =>
    byView || made(name) || written(name) || (asked.has(name) && startsEmpty(name)) ? [name] : [],
  );
}

/**
 * A write on the page: a style written on an element (`.style.top = …`, `.style[name] = …`, the
 * framework's `setStyle`), an attribute set, or an element put into it by one of the DOM's own calls, whatever it is called on.
 */
const WRITES = new RegExp(
  String.raw`\.\s*(?:style\s*(?:\.\s*${ID}|\[[^\]]*\]+)\s*=(?![=>])|(?:setStyle|setAttribute|appendChild|insertBefore|append|prepend|insertAdjacentElement|insertAdjacentHTML|replaceChildren)\s*\()`,
  'u',
);

/**
 * Whether what the framework runs of a class (`chain[0]`, then each class it extends) as it starts,
 * checks it or has drawn it (`STARTS`) writes on the page (`WRITES`), at its own element or a part's, there or in the
 * methods and getters they reach on the instance (`readsIn`): the class makes part of the page.
 */
export function writesPage(chain: Shaped[]): boolean {
  return [...STARTS].some((hook) => {
    const code = definitionIn(chain, hook, ['method']);
    if (code === undefined) return false;
    const reached = [...readsIn(code, chain)].map(
      (name) => definitionIn(chain, name, ['method', 'get']) ?? '',
    );
    return [code, ...reached].some((one) => WRITES.test(one));
  });
}

/** A statement that declares a function or a class: it stays as written, where it is hoisted. */
const DECLARES = /^(?:(?:async\s+)?function\b|class\b)/u;
const SUPER = /^super\s*\(/u;
const BLOCK_SCOPED = /^(?:const|let)(?=\s)/u;

/**
 * The class `text` (`chain[0]` its shape, then each class it extends) as the copy carries it: the
 * framework's own static members (`ɵ…`) left out; each instance field's first value given to
 * `$field`, which loses the field when it fails, a static or private one's to `$value`; a static
 * block in a `try`; and its constructor and hooks one statement at a time. `derived`: it extends a
 * class, so its constructor's statements up to its `super(…)` stay as written.
 */
export function carriedClass(text: string, chain: Shaped[], derived: boolean): string {
  const [own] = chain;
  if (own === undefined || own.members.length === 0) return text;
  const out: string[] = [text.slice(0, own.body.start)];
  let cursor = own.body.start;
  for (const member of own.members) {
    out.push(text.slice(cursor, member.span.start));
    out.push(memberText(text, member, chain, derived));
    cursor = member.span.end;
  }
  out.push(text.slice(cursor));
  return out.join('');
}

/** One member of the class `text` (`chain[0]` its shape) as the copy carries it. */
function memberText(text: string, member: Member, chain: Shaped[], derived: boolean): string {
  const code = chain[0]?.code ?? '';
  const { span, name, kind, isStatic } = member;
  if (kind === 'field' && isStatic && name.startsWith('ɵ')) return declaredOf(text, code, span);
  if (kind === 'field' && member.value >= 0) {
    const head = text.slice(span.start, member.value);
    const last = code.slice(member.value, span.end).trimEnd().endsWith(';')
      ? code.lastIndexOf(';', span.end)
      : span.end;
    const first = text.slice(member.value, last).trim();
    const kept =
      isStatic || name.startsWith('#')
        ? `$value(() => (${first}))`
        : `$field(this, ${JSON.stringify(name)}, () => (${first}))`;
    return `${head} ${kept};`;
  }
  if (kind === 'block') {
    const open = code.indexOf('{', span.start);
    return `static { try ${text.slice(open, span.end)} catch { /* not carried */ } }`;
  }
  if (kind === 'method' && !isStatic && name === 'constructor')
    return stepped(text, member, chain, derived ? 'derived' : 'base');
  if (kind === 'method' && !isStatic && STEPPED_HOOKS.has(name))
    return stepped(text, member, chain, 'hook');
  return text.slice(span.start, span.end);
}

const PROVIDERS = /\bproviders\s*:\s*\[/u;
const QUERIES = /\bqueries\s*:\s*\[/u;
const VIEW_QUERIES = /\bviewQueries\s*:\s*\[/u;
const HOST_DIRECTIVES = /\bhostDirectives\s*:\s*\[/u;
const INPUTS = /\binputs\s*:\s*\{/u;
const TRANSFORM = /^transformFunction\s*:\s*/u;

/** The lists of the framework's own static declaration of a class a copy keeps, by their name. */
const KEPT_LISTS = [
  { list: PROVIDERS, as: '$providers' },
  { list: QUERIES, as: '$queries' },
  { list: VIEW_QUERIES, as: '$viewQueries' },
];

/** The span of the list `list` opens in `code` between `from` and `to`, brackets in; null when none. */
function listAt(code: string, list: RegExp, from: number, to: number): Span | null {
  const found = list.exec(code.slice(from, to));
  if (found === null) return null;
  const start = from + found.index + found[0].length - 1;
  const end = closing(code, start);
  return end < 0 ? null : { start, end: end + 1 };
}

/**
 * The framework's own static declaration of the class (`ɵ…`, left out) as what the copy keeps of
 * it, each worked out when the runtime asks: the providers it lists (`$providers`), for a part
 * drawn inside the copy that asks for one, its content queries (`$queries`), which the runtime
 * gives the copies drawn inside it, and its view queries (`$viewQueries`), which it gives what the
 * copy's own view draws; nothing of a list it lacks. The classes the framework makes on its
 * host with it (`$hostDirectives`), by their own names, which its module imports as well. And the
 * transform of each input that has one (`$transforms`), those of the classes it extends too.
 */
function declaredOf(text: string, code: string, span: Span): string {
  const hosted = namedBy(code, text, span, [HOST_DIRECTIVES], 'directive');
  const made = transformsIn(code, text, span);
  return [
    ...KEPT_LISTS.flatMap(({ list, as }) => {
      const at = listAt(code, list, span.start, span.end);
      return at === null ? [] : [`static ${as} = () => (${text.slice(at.start, at.end)});`];
    }),
    ...(hosted.length === 0 ? [] : [`static $hostDirectives = () => [${hosted.join(', ')}];`]),
    ...(made.length === 0
      ? []
      : [`static $transforms = () => ({ ...super.$transforms?.(), ${made.join(', ')} });`]),
  ].join(' ');
}

/**
 * The transform of each input the framework's declaration of a class gives one, as `member:
 * transform`: the third of the input's list, or its `transformFunction` (null for a signal input,
 * whose own call holds it).
 */
function transformsIn(code: string, text: string, span: Span): string[] {
  const at = listAt(code, INPUTS, span.start, span.end);
  if (at === null) return [];
  return listed(code, at.start + 1, at.end - 1).flatMap((one) => {
    const [, name, open = ''] =
      /^([\w$]+)\s*:\s*([[{])/u.exec(code.slice(one.start, one.end)) ?? [];
    if (name === undefined) return [];
    const from = code.indexOf(open, one.start) + 1;
    const parts = listed(code, from, one.end - 1).map((part) => text.slice(part.start, part.end));
    const given = open === '[' ? parts[2] : parts.find((part) => TRANSFORM.test(part));
    const transform = given?.replace(TRANSFORM, () => '') ?? 'null';
    return transform === 'null' ? [] : [`${name}: ${transform}`];
  });
}

/**
 * What each entry `key: …` of the lists `lists` of the framework's declaration of a class names, the
 * member at `span` of its code (strings masked) and its text: a string's text, or a name's last part
 * (`i1.Item` is `Item`). A list of names (a template's reference names) names nothing.
 */
function namedBy(code: string, text: string, span: Span, lists: RegExp[], key: string): string[] {
  const entry = new RegExp(String.raw`\b${key}\s*:\s*"?(?:${ID}\.)?(${ID})`, 'gu');
  return lists.flatMap((list) => {
    const at = listAt(code, list, span.start, span.end);
    if (at === null) return [];
    return [...text.slice(at.start, at.end).matchAll(entry)].map(([, name = '']) => name);
  });
}

/** The fields the content and view queries of the framework's declaration of a class fill. */
export const queriedIn = (code: string, text: string, span: Span): string[] =>
  namedBy(code, text, span, [QUERIES, VIEW_QUERIES], 'propertyName');

/** The class or token each content and view query of the framework's declaration asks for. */
export const askedIn = (code: string, text: string, span: Span): string[] =>
  namedBy(code, text, span, [QUERIES, VIEW_QUERIES], 'predicate');

/** What a class's code asks for from around its own element: `inject(X)`, unless `self: true`. */
const TAKEN = new RegExp(
  String.raw`${UNBOUND}inject\(\s*(?:forwardRef\(\(\) => )?(?:${ID}\.)?(${ID})(?![\w$.])(?![^)]*\bself: true)`,
  'gu',
);

/** Each class or token the masked code of a class asks for (`TAKEN`). */
export const takenIn = (code: string): string[] =>
  [...code.matchAll(TAKEN)].map(([, name = '']) => name);

/** The token each provider of the framework's declaration of a class gives. */
export const givenIn = (code: string, text: string, span: Span): string[] =>
  namedBy(code, text, span, [PROVIDERS], 'provide');

/**
 * The fields the input table of the framework's declaration of a class fills, whatever name each is
 * bound under: the member at `span` of its code (strings masked).
 */
export function inputsIn(code: string, span: Span): string[] {
  const at = listAt(code, INPUTS, span.start, span.end);
  if (at === null) return [];
  return [...code.slice(at.start + 1, at.end - 1).matchAll(/(?:^|[{,])\s*([\w$]+)\s*:/gu)].map(
    ([, name = '']) => name,
  );
}

/** What `read` finds in the framework's declaration of a class (its static `ɵ…` members). */
export const declaredIn = (
  { shaped, text }: { shaped: Shaped; text: string },
  read: typeof queriedIn,
): string[] =>
  shaped.members
    .filter((one) => one.isStatic && one.name.startsWith('ɵ'))
    .flatMap((one) => read(shaped.code, text, one.span));

const EFFECT = /(?<![\p{ID_Continue}$.])effect\s*\(/u;

/**
 * A statement (`code`, its strings masked) with the options of the effect it starts left out: the
 * copy's effect runs with the copy, so where it was to run, which may not be carried, loses nothing.
 */
function effectAlone(text: string, code: string): string {
  const call = EFFECT.exec(code);
  if (call === null) return text;
  const open = call.index + call[0].length - 1;
  const [run, options] = listed(code, open + 1, closing(code, open));
  if (run === undefined || options === undefined) return text;
  return text.slice(0, run.end) + text.slice(options.end);
}

/**
 * A constructor or a hook with each statement of its body a step of its own (`$step`, `$fail`,
 * `$done`), an effect it starts with no options (`effectAlone`): one that throws, or reads a member
 * already lost, loses what it may set (`effectsIn`). A `const` or `let` at the body's top becomes a `var`, so the later steps still
 * read it. A constructor starts its steps with `$settle`, which loses the fields that failed so
 * far; a derived one only after its `super(…)`, and one with no `super(…)` at its top stays as
 * written.
 */
function stepped(
  text: string,
  { span }: Member,
  chain: Shaped[],
  as: 'base' | 'derived' | 'hook',
): string {
  const code = chain[0]?.code ?? '';
  const params = code.indexOf('(', span.start);
  const shut = params < 0 ? -1 : closing(code, params);
  const open = shut < 0 ? -1 : code.indexOf('{', shut);
  const close = open < 0 ? -1 : closing(code, open);
  if (close < 0 || close > span.end) return text.slice(span.start, span.end);
  const statements = pieces(code, open + 1, close);
  const at =
    as === 'derived'
      ? statements.findIndex((one) => SUPER.test(code.slice(one.start, one.end)))
      : -1;
  if (as === 'derived' && at < 0) return text.slice(span.start, span.end);
  const asWritten = statements.slice(0, at + 1).map((one) => text.slice(one.start, one.end));
  const steps = statements.slice(at + 1).map((one) => {
    const statement = text.slice(one.start, one.end);
    const own = code.slice(one.start, one.end);
    if (DECLARES.test(own)) return statement;
    const names = JSON.stringify(effectsIn(own, chain));
    const body = effectAlone(statement, own).replace(BLOCK_SCOPED, 'var');
    return `$step(); try { ${body} } catch { $fail(); } finally { $done(this, ${names}); }`;
  });
  const settle = as === 'hook' ? [] : ['$settle(this);'];
  const lines = [...asWritten, ...settle, ...steps];
  return `${text.slice(span.start, open + 1)}\n    ${lines.join('\n    ')}\n  ${text.slice(close, span.end)}`;
}
