// The trial's variants of one component's example: its opening holding a button, its optional
// strings and booleans written, its values sampled, its initial state, one item pushed or its own
// method called.

import type { DescribedComponent, DescribedExample, DescribedProp } from '../../../described.ts';
import type { Push } from '../../../type-facts.ts';
import { COLOR_SAMPLE, DATE_SAMPLE, SRC_SAMPLE } from '../values.ts';
import { inWords } from '../words.ts';
import { tagOf } from './elements.ts';

/** The element child: one focusable element holding the name in words, for a component that takes one element; the imports its opening needs. Null when it holds no element, or when its children are an array: one element child is never a list. */
export const withButton = (c: DescribedComponent): DescribedExample | null =>
  c.opening === null ||
  c.alone === null ||
  c.props.some((p) => p.name === 'children' && (p.type === 'array' || p.type === 'callback'))
    ? null
    : {
        title: 'Default',
        code: `${c.opening}<button type="button">${inWords(c.name)}</button></${c.name}>`,
        imports: c.alone.imports,
      };

/** `code` with `attrs` written right after the first element named `name`, never one whose longer name starts with it. */
export const withAttrs = (name: string, code: string, attrs: string): string =>
  code.replace(new RegExp(`<${name}(?=[\\s>/])`), (start) => `${start}${attrs}`);

/** The names of the optional props of a kind, in the order declared. */
const optionalOf = (c: DescribedComponent, type: DescribedProp['type']): string[] =>
  c.props.filter((p) => p.type === type && p.required !== true).map((p) => p.name);

/** Each name as an attribute: ` a b`. */
const attrsOf = (names: string[]): string => names.map((name) => ` ${name}`).join('');

/** `alone` with every optional string and node prop but `children` written by its name in words, a `src` the sample source (words would be a failed request). */
export const withStrings = (c: DescribedComponent, alone: DescribedExample): DescribedExample => ({
  ...alone,
  code: withAttrs(
    c.name,
    alone.code,
    attrsOf(
      c.props
        .filter(
          (p) =>
            (p.type === 'string' || p.type === 'node') &&
            p.required !== true &&
            p.name !== 'children',
        )
        .map((p) => `${p.name}="${p.name === 'src' ? SRC_SAMPLE : inWords(p.name)}"`),
    ),
  ),
});

/** HTML's global attributes that hide, block or disable whatever carries them. */
const HIDES = new Set(['hidden', 'inert', 'disabled']);

/** Whether the opening tag `tag` writes the attribute `name`. */
export const writes = (tag: string, name: string): boolean =>
  new RegExp(` ${name}(?=[\\s>/=])`).test(tag);

/** `code` with every optional boolean prop of `c` it does not write on, as its bare name, but those HTML hides with: code may require a prop its type leaves optional. */
function flagged(c: DescribedComponent, code: string): string {
  const tag = tagOf(c.name, code);
  const flags = optionalOf(c, 'boolean').filter((n) => !HIDES.has(n) && !writes(tag, n));
  return withAttrs(c.name, code, attrsOf(flags));
}

/** `c` with its optional booleans on in its opening. */
export const withOwnFlags = (c: DescribedComponent): DescribedComponent =>
  c.opening === null ? c : { ...c, opening: flagged(c, c.opening) };

/** `alone` with its flags on. */
export const withFlags = (c: DescribedComponent, alone: DescribedExample): DescribedExample => ({
  ...alone,
  code: flagged(c, alone.code),
});

/**
 * `code` with each required number of `c` written `number`, each required string the sample source
 * and each required boolean true: the last resort for a package that refuses 0, fetches what a string
 * names, or draws only once a required flag is on.
 */
function requiredSampled(c: DescribedComponent, code: string, number = 1): string {
  let out = code;
  for (const p of c.props) {
    if (p.required !== true) continue;
    const swap: [string, string] | undefined =
      p.type === 'number'
        ? ['{0}', `{${number}}`]
        : p.type === 'string'
          ? [`"${inWords(p.name)}"`, `"${SRC_SAMPLE}"`]
          : p.type === 'boolean'
            ? ['{false}', '{true}']
            : undefined;
    if (swap === undefined) continue;
    const [from, to] = swap;
    out = out.replace(` ${p.name}=${from}`, () => ` ${p.name}=${to}`);
  }
  return out;
}

/** `requiredSampled` with each optional number `code` does not write `number` too. */
function sampled(c: DescribedComponent, code: string, number = 1): string {
  const tag = tagOf(c.name, code);
  const numbers = optionalOf(c, 'number')
    .filter((name) => !writes(tag, name))
    .map((name) => `${name}={${number}}`);
  return withAttrs(c.name, requiredSampled(c, code, number), attrsOf(numbers));
}

/** `alone` with the samples of what it requires: its optional numbers may belong to another shape of its props. */
export const withRequiredSamples = (
  c: DescribedComponent,
  alone: DescribedExample,
): DescribedExample => ({
  ...alone,
  code: requiredSampled(c, alone.code),
});

/** `alone` with its samples, each number `number`. */
export const withSamples = (
  c: DescribedComponent,
  alone: DescribedExample,
  number = 1,
): DescribedExample => ({
  ...alone,
  code: sampled(c, alone.code, number),
});

/** `c` with its samples in its opening. */
export const withOwnSamples = (c: DescribedComponent): DescribedComponent =>
  c.opening === null ? c : { ...c, opening: sampled(c, c.opening) };

/** `code` with every number prop of `c` written 0: the optional ones too, one written 1 swapped. */
function zeroed(c: DescribedComponent, code: string): string {
  let out = code;
  const added: string[] = [];
  for (const p of c.props) {
    if (p.type !== 'number') continue;
    if (writes(tagOf(c.name, out), p.name)) {
      out = out.replace(new RegExp(` ${p.name}=\\{\\d+\\}`), () => ` ${p.name}={0}`);
    } else if (p.required !== true) {
      added.push(`${p.name}={0}`);
    }
  }
  return withAttrs(c.name, out, attrsOf(added));
}

/** `alone` with its numbers 0. */
export const withZeros = (c: DescribedComponent, alone: DescribedExample): DescribedExample => ({
  ...alone,
  code: zeroed(c, alone.code),
});

/** `c` with its numbers 0 in its opening. */
export const withOwnZeros = (c: DescribedComponent): DescribedComponent =>
  c.opening === null ? c : { ...c, opening: zeroed(c, c.opening) };

/** `code` with each required prop that takes a string (a string, or a union) written `COLOR_SAMPLE`. */
function requiredColoured(c: DescribedComponent, code: string): string {
  let out = code;
  for (const p of c.props) {
    if (p.required !== true || (p.type !== 'string' && p.type !== 'union')) continue;
    out = out.replace(` ${p.name}="${inWords(p.name)}"`, () => ` ${p.name}="${COLOR_SAMPLE}"`);
  }
  return out;
}

/**
 * `requiredColoured`, and each state default of `c` that holds a string (a prop of type string or
 * union) and that its tag does not write, `COLOR_SAMPLE`. A state whose value is no string is not
 * covered.
 */
function coloured(c: DescribedComponent, code: string): string {
  const out = requiredColoured(c, code);
  const tag = tagOf(c.name, out);
  const defaults = c.pairs.flatMap((pair) => {
    const p = c.props.find((q) => q.name === pair.default);
    return p !== undefined && (p.type === 'string' || p.type === 'union') && !writes(tag, p.name)
      ? [` ${p.name}="${COLOR_SAMPLE}"`]
      : [];
  });
  return withAttrs(c.name, out, defaults.join(''));
}

/** `alone` with its colours. */
export const withColors = (c: DescribedComponent, alone: DescribedExample): DescribedExample => ({
  ...alone,
  code: coloured(c, alone.code),
});

/** `alone` with the colours of what it requires, no state default written. */
export const withRequiredColors = (
  c: DescribedComponent,
  alone: DescribedExample,
): DescribedExample => ({ ...alone, code: requiredColoured(c, alone.code) });

/** `c` with the colours of what it requires in its opening. */
export const withOwnRequiredColors = (c: DescribedComponent): DescribedComponent =>
  c.opening === null ? c : { ...c, opening: requiredColoured(c, c.opening) };

/** `c` with its colours in its opening. */
export const withOwnColors = (c: DescribedComponent): DescribedComponent =>
  c.opening === null ? c : { ...c, opening: coloured(c, c.opening) };

/** A string an attribute or a member of an object holds, with the name it stands under. */
const NAMED_STRING = /\b(\w+)(="|: ")([^"]*)(?=")/g;

/**
 * `code` with a date in place of the words of some of its strings, which say no more than their
 * names: of one string at a time, then of two, then of all, so that the first that draws dates no
 * string that may keep its words.
 */
export function withDates(code: string): string[] {
  const places = [...code.matchAll(NAMED_STRING)]
    .filter(([, name = '', , text]) => text === inWords(name))
    .map(({ 0: whole, 3: text = '', index }) => ({
      from: index + whole.length - text.length,
      to: index + whole.length,
    }));
  const pairs = places.flatMap((one, i) => places.slice(i + 1).map((other) => [one, other]));
  const sets = [...places.map((one) => [one]), ...pairs, ...(places.length > 2 ? [places] : [])];
  return sets.map((set) =>
    set.reduceRight((out, { from, to }) => out.slice(0, from) + DATE_SAMPLE + out.slice(to), code),
  );
}

/** `code` with the enum prop `prop` of `c` written `value`, in place of what its tag writes. */
export const withValue = (
  c: DescribedComponent,
  code: string,
  prop: string,
  value: string,
): string => withAttrs(c.name, withoutAttr(c.name, code, prop), ` ${prop}="${value}"`);

/** The `{...}` value of the attribute `name` in `code`: where it starts and ends, and what it holds. */
function braceValue(code: string, name: string): { from: number; to: number; expr: string } {
  const from = code.indexOf(` ${name}={`) + name.length + 2;
  let depth = 0;
  let to = from;
  do {
    if (code[to] === '{') depth++;
    if (code[to] === '}') depth--;
    to++;
  } while (depth > 0);
  return { from, to, expr: code.slice(from + 1, to - 1) };
}

/** `code` without the attribute `attr` on the tag of its first element named `name`. */
export function withoutAttr(name: string, code: string, attr: string): string {
  const tag = tagOf(name, code);
  const at = tag.search(new RegExp(` ${attr}(?=[\\s>/=])`));
  if (at < 0) return code;
  const after = at + attr.length + 1;
  const [quoted = ''] = /^="[^"]*"/.exec(tag.slice(after)) ?? [];
  const to = tag.startsWith('={', after) ? braceValue(tag, attr).to : after + quoted.length;
  return code.replace(tag, () => `${tag.slice(0, at)}${tag.slice(to)}`);
}

/** The attributes the tag of the first element named `name` in `code` writes, each by its name, as written after a space; none of an element a value holds. */
function attributesOf(name: string, code: string): Map<string, string> {
  const found = new Map<string, string>();
  let rest = tagOf(name, code).slice(name.length + 1);
  for (;;) {
    const [head = '', attr = ''] = /^ ([\w-]+)(?:="[^"]*")?/.exec(rest) ?? [];
    if (attr === '') return found;
    const to = rest.startsWith('={', head.length) ? braceValue(rest, attr).to : head.length;
    found.set(attr, rest.slice(0, to));
    rest = rest.slice(to);
  }
}

/** What an attribute shows, by how it is written, the likeliest first: a list, an element, a picture, a number, then the rest, a string that may name a class among them. */
const SHOWS: ((attr: string) => boolean)[] = [
  (attr) => attr.includes('={['),
  (attr) => attr.includes('={<'),
  (attr) => attr.includes(SRC_SAMPLE),
  (attr) => /=\{\d+\}$/.test(attr),
  () => true,
];

/** `alone` with one attribute its `full` adds, once for each, what shows first. */
export function withOneMore(c: DescribedComponent, alone: DescribedExample): DescribedExample[] {
  if (c.full === null) return [];
  const own = attributesOf(c.name, alone.code);
  const more = [...attributesOf(c.name, c.full.code)].flatMap(([name, attr]) =>
    own.has(name) ? [] : [attr],
  );
  const rank = (attr: string): number => SHOWS.findIndex((shows) => shows(attr));
  return more.sort((a, b) => rank(a) - rank(b)).map((attr) => withMore(c, alone, attr));
}

/** Each list the full opening of `c` writes and `code` does not, as an attribute; never a state, whose items name others. */
function listsOf(c: DescribedComponent, code: string): string[] {
  const { fullOpening } = c;
  if (fullOpening === null) return [];
  const tag = tagOf(c.name, code);
  return c.props
    .filter(({ name }) => !c.pairs.some((pair) => pair.value === name || pair.default === name))
    .filter(({ name }) => fullOpening.includes(` ${name}={[`) && !writes(tag, name))
    .map(({ name }) => ` ${name}={${braceValue(fullOpening, name).expr}}`);
}

/** `alone` with `attrs` of its `full` written on it, and the names of the package they use. */
const withMore = (
  c: DescribedComponent,
  alone: DescribedExample,
  attrs: string,
): DescribedExample => ({
  ...alone,
  code: withAttrs(c.name, alone.code, attrs),
  imports: [
    ...new Set([
      ...alone.imports,
      ...(c.full?.imports ?? []).filter((one) => new RegExp(`\\b${one}\\b`).test(attrs)),
    ]),
  ],
});

/** `alone` with its lists. */
export const withLists = (c: DescribedComponent, alone: DescribedExample): DescribedExample =>
  withMore(c, alone, listsOf(c, alone.code).join(''));

/** `c` with one of its lists in its opening, once for each. */
export function withOwnList(c: DescribedComponent): DescribedComponent[] {
  const { alone, opening } = c;
  if (alone === null || opening === null) return [];
  return listsOf(c, opening).map((list) => ({
    ...c,
    alone: withMore(c, alone, list),
    opening: withAttrs(c.name, opening, list),
  }));
}

/**
 * `code` beside a hidden element that, once mounted, is clicked once and calls the method `name` of
 * `c`, as a button of a person's page does. It has no box, so what opens is all the example draws
 * and is what the comparison reads. Its `ref` makes the click, as a component's own may be given
 * again each time it draws.
 */
function shownByMethod(
  c: DescribedComponent,
  code: string,
  name: string,
  takesEvent: boolean,
): DescribedExample {
  const call = takesEvent ? `(e) => { c.${name}(e); }` : `() => { c.${name}(); }`;
  const click = 'b.addEventListener("click", at.show, { once: true }); b.click();';
  const span = `<span hidden ref={(b) => { if (b) setTimeout(() => { ${click} }); }} />`;
  const held = withAttrs(c.name, code, ` ref={(c) => { if (c) at.show = ${call}; }}`);
  return {
    title: 'Default',
    code: `{((at) => <>${span}${held}</>)({ show: (_: MouseEvent) => {} })}`,
    imports: c.alone?.imports ?? [c.name],
  };
}

/**
 * `code` with a method of `c` called (`shownByMethod`), or beside a hidden element whose `ref`
 * pushes one item with `push` once mounted (the timer lets the holder subscribe first). A push of a
 * prop's value hoists the value the code writes for that prop into a name both share; one of an
 * export calls it by its path, and its import joins.
 * Every member of an object it takes is the name of `c` in words: whichever it draws, they show.
 * A callee that is no member path of a prop or an export is not covered.
 */
export function pushed(c: DescribedComponent, code: string, push: Push): DescribedExample {
  if (push.argument === 'event' || push.argument === 'nothing') {
    return shownByMethod(c, code, push.path.join('.'), push.argument === 'event');
  }
  const words = `"${inWords(c.name)}"`;
  const argument =
    push.argument === 'words'
      ? words
      : `{ ${push.argument.map((m) => `${m}: ${words}`).join(', ')} }`;
  const callee = `${push.of === '' ? '' : 's.'}${push.path.join('.')}`;
  const span = `<span hidden ref={(e) => { if (e) setTimeout(() => { ${callee}(${argument}); }); }} />`;
  const imports = c.alone?.imports ?? [c.name];
  if (push.of === '') {
    return {
      title: 'Default',
      code: `<>${code}${span}</>`,
      imports: [...imports, push.path[0] ?? ''],
    };
  }
  const { from, to, expr } = braceValue(code, push.of);
  return {
    title: 'Default',
    code: `{((s) => <>${code.slice(0, from)}{s}${code.slice(to)}${span}</>)(${expr})}`,
    imports,
  };
}

/** One part of a selector: `#id`, `.class` or `[attr]` or `[attr="v"]`. */
const SELECTOR_PART = /#([\w-]+)|\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g;

/**
 * An element a selector matches, holding `Target`, written as JSX: a tag, `#id`, `.class`,
 * `[attr]`, `[attr="v"]`, compound (a `span` when it names no tag). A combinator, a list or a
 * pseudo class gives null.
 */
export function elementFor(selector: string): string | null {
  const parsed = /^([a-z][a-z0-9]*)?((?:#[\w-]+|\.[\w-]+|\[[\w-]+(?:="[^"]*")?\])*)$/.exec(
    selector,
  );
  if (parsed === null || selector === '') return null;
  const tag = parsed[1] ?? 'span';
  let id = '';
  const classes: string[] = [];
  let attrs = '';
  for (const [, i, k, name, value] of (parsed[2] ?? '').matchAll(SELECTOR_PART)) {
    if (i !== undefined) id = ` id="${i}"`;
    else if (k !== undefined) classes.push(k);
    else attrs += value === undefined ? ` ${name}` : ` ${name}="${value}"`;
  }
  const className = classes.length === 0 ? '' : ` className="${classes.join(' ')}"`;
  return `<${tag}${id}${className}${attrs}>Target</${tag}>`;
}

/** `c` drawn through a subclass that gives its base class the `render` React asks for. */
export const asBase = (c: DescribedComponent): DescribedExample => ({
  title: 'Default',
  code: `{(() => { class Drawn extends ${c.name} { render() { return <span>${inWords(c.name)}</span>; } } return <Drawn />; })()}`,
  imports: [c.name],
});

/** What the opened variant writes for the optional prop `p` of `c`, or null: the initial state by kind. */
function initialOf(c: DescribedComponent, p: DescribedProp): string | null {
  const state = c.pairs.find((pair) => pair.value === p.name);
  if (p.name === 'value')
    return p.type === 'string' && state === undefined ? 'value="value"' : null;
  if (state !== undefined && p.type === 'boolean') {
    // A controlled flag with no default prop of its own: on.
    return c.props.some((q) => q.name === state.default) ? null : p.name;
  }
  if (!/^default[A-Z]/.test(p.name)) return null;
  if (p.type === 'boolean') return p.name;
  if (p.type === 'number') return `${p.name}={0}`;
  if (p.type === 'string') return `${p.name}="value"`;
  // An array of strings only, and only as `full` writes it, so a parent and its part match.
  const array = new RegExp(` ${p.name}=(\\{\\["[^"]*"\\]\\})`).exec(c.full?.code ?? '');
  return p.type === 'array' && array !== null ? `${p.name}=${array[1]}` : null;
}

/**
 * `code` with the initial state of `c` written, each one its tag does not write yet: every optional
 * `default<X>` by its kind (a boolean on, a number 0, a string and an array of strings the text a
 * required `value` gets), a `value` that is no state of `c` the same text, and a controlled boolean
 * with no default prop on. Other booleans stay off: one may keep the component closed.
 */
export function withDefaults(c: DescribedComponent, code: string): string {
  const tag = tagOf(c.name, code);
  const initial = c.props
    .filter((p) => p.required !== true && !writes(tag, p.name))
    .map((p) => initialOf(c, p))
    .filter((attr) => attr !== null)
    .map((attr) => ` ${attr}`);
  return withAttrs(c.name, code, initial.join(''));
}

/** `example` opened: the initial state of each of `members` written on it. */
export const opened = (
  members: DescribedComponent[],
  example: DescribedExample,
): DescribedExample => ({
  ...example,
  code: members.reduce((code, m) => withDefaults(m, code), example.code),
});
