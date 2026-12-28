// The values an example writes for a prop, from its type alone: by its kind, what its module makes,
// what the page holds, a literal of its members, or a function that hands on what it gets.

import type { DescribedProp } from '../../described.ts';
import type { ExportFacts, PropFacts, TypeFacts, TypeKind } from '../../type-facts.ts';
import { isHook } from './component.ts';
import { describeProp, propType } from './props.ts';
import type { Taker } from './takers.ts';
import { commonPrefix, inWords } from './words.ts';

/**
 * A small grey square as an SVG data URL: the sample of a string named `src` or ending in `Src`,
 * whose words the page would fetch as a file that is not there. A sample, not a style, so its colour
 * is raw.
 */
export const SRC_SAMPLE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='%23ccc'/%3E%3C/svg%3E";

/** A neutral grey: the sample of a required `color`, the name of a colour in CSS, HTML and SVG. */
export const COLOR_SAMPLE = '#ccc';

/** A day, the same in every compile: words make no date, and a formatter may throw on that. */
export const DATE_SAMPLE = '2026-01-15';

/** A string that names a date: `date`, `startDate`, or a past participle with `At`. */
const NAMES_DATE = /^date$|Date$|(?:ed|sent|paid|seen)At$/;

/** A string that names a class, or what a package's classes begin with. */
const NAMES_CLASS = /(?:^class|Class)(?:Name)?$|(?:Cls|Prefix)$/;

/**
 * The sample of the DOM's `File`: a small image with its type, as a part that previews it reads the
 * type. The `\u003c` and `\u003e` stand for the angle brackets in the code it writes, so the written
 * code holds no tag that a reader of tags in code would take for one.
 */
const FILE_SAMPLE =
  'new File(["\\u003csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'8\' height=\'8\'/\\u003e"], "file.svg", { type: "image/svg+xml" })';

/** The components a render function hands its value to, by that value's type; null hands on nothing. */
export type Takers = Map<string, Taker[]> | null;

/** The text of a string by its name; a string that names an id is one word, the same everywhere. */
function textOf(name: string): string {
  if (name === 'src' || name.endsWith('Src')) return SRC_SAMPLE;
  if (name === 'color') return COLOR_SAMPLE;
  if (NAMES_DATE.test(name)) return DATE_SAMPLE;
  // The page knows no element of another name.
  if (name === 'tag') return 'div';
  // Its code may write it into a selector.
  if (NAMES_CLASS.test(name)) return inWords(name).replaceAll(' ', '-');
  return name === 'id' || name.endsWith('Id') ? 'id' : inWords(name);
}

/** The value a kind gets as a prop, as an expression; undefined when the kind has none to write. */
export function kindValue(
  kind: DescribedProp['type'] | TypeKind,
  name: string,
): string | undefined {
  switch (kind) {
    case 'string':
    case 'node':
      return `"${textOf(name)}"`;
    case 'boolean':
      return 'false';
    case 'number':
      return '0';
    case 'array':
      return '[]';
    default:
      return undefined;
  }
}

/** The value of the first kind that has one: any member of a union is accepted. */
export const firstValue = (kinds: TypeKind[], name: string): string | undefined =>
  kinds.map((kind) => kindValue(kind, name)).find((value) => value !== undefined);

/** An element holding the name in words. */
const spanOf = (name: string): string => `<span>${inWords(name)}</span>`;

/** That element with a key, as the full example writes it: a component may put it in a list. */
export const keyedSpan = (name: string): string =>
  `<span key="${inWords(name)}">${inWords(name)}</span>`;

/** An expression with the names of the package it uses. */
export type Written = { code: string; imports: string[] };

/** What a value is written with: the makers of its module, and whether it is the full example's. */
export type Means = { makers: ExportFacts[]; full: boolean };

export const plain = (code: string): Written => ({ code, imports: [] });

/** Values in a row, an empty one left out; undefined when one is missing. */
function inRow(values: (Written | undefined)[]): Written | undefined {
  const written = values.filter((one) => one !== undefined);
  if (written.length < values.length) return undefined;
  return {
    code: written.flatMap(({ code }) => (code === '' ? [] : [code])).join(', '),
    imports: written.flatMap((one) => one.imports),
  };
}

export const draws = (returns: TypeFacts['returns']): returns is 'node' | 'element' =>
  returns === 'node' || returns === 'element';

/**
 * What a callback returns: its name in a span for a node or an element, with a key in the full
 * example; else by its kinds, else the object it gives.
 */
function returned(facts: PropFacts, means: Means): Written {
  const { returns, result } = facts.type;
  if (draws(returns)) return plain((means.full ? keyedSpan : spanOf)(facts.name));
  const value = firstValue(returns, facts.name);
  if (value !== undefined) return plain(value);
  if (!returns.includes('object')) {
    return plain(returns.includes('callable') ? '() => {}' : '{}');
  }
  // React takes no hook's call inside a callback.
  const calls = { ...means, makers: means.makers.filter((maker) => !isHook(maker)) };
  const made = result && valueFor({ ...facts, tags: [], type: result }, calls);
  if (made === undefined) return plain('({})');
  // After an arrow a brace opens the function's body.
  return made.code.startsWith('{') ? { ...made, code: `(${made.code})` } : made;
}

/** An enum's value: its default, else its first. */
export const enumValue = (prop: DescribedProp): string | undefined =>
  typeof prop.default === 'string' ? prop.default : prop.values?.[0];

/** What its record holds, written by its type; undefined when it is not read or has no value. */
const itemOf = (facts: PropFacts, means: Means): Written | undefined =>
  facts.type.item && valueFor({ ...facts, tags: [], type: facts.type.item }, means);

/** It names one of several values, as a status does. */
const isChoice = ({ optional, type }: PropFacts): boolean => optional && type.literals.length > 1;

/**
 * The item's type once for each value of its first choice, which that one then names alone; a string
 * that is an id is one of its own from the second on. An item with no choice is one.
 */
function itemsOf(item: TypeFacts): TypeFacts[] {
  const { members = [] } = item;
  const choice = members.find(isChoice);
  if (choice === undefined) return [item];
  const isId = ({ name, type }: PropFacts): boolean =>
    textOf(name) === 'id' && (type.unknown || type.kinds.includes('string'));
  return choice.type.literals.map((value, index) => ({
    ...item,
    members: members.map((one) => {
      if (one === choice) return { ...one, type: { ...one.type, literals: [value] } };
      if (index === 0 || !isId(one)) return one;
      return { ...one, type: { ...one.type, unknown: false, sample: `id-${index + 1}` } };
    }),
  }));
}

/**
 * An array of one item, in the full example of each of `itemsOf` written differently, a tuple's with
 * a value in each place; undefined for a type that is no array, or an item with no value.
 */
export function listOf(facts: PropFacts, means: Means): Written | undefined {
  const { kinds, item, tuple } = facts.type;
  const written = (type: TypeFacts) => valueFor({ ...facts, tags: [], type }, means);
  if (tuple !== undefined) {
    const places = inRow(tuple.map(written));
    return places && { ...places, code: `[${places.code}]` };
  }
  if (!kinds.includes('array') || item === undefined) return undefined;
  const items = (means.full ? itemsOf(item) : [item]).map(written);
  const codes = items.map((one) => one?.code);
  const all = inRow(items.filter((one, index) => codes.indexOf(one?.code) === index));
  return all && { ...all, code: `[${all.code}]` };
}

/** What the page holds; `never`, as the type may ask for one tag's element. */
const GLOBALS = {
  element: 'document.body as never',
  ref: '{ current: document.body as never }',
  window: 'window',
};

/**
 * What the page holds, the value of a class of TypeScript's lib, or a literal of the required
 * members, in the full example of the optional ones that are read too, but a choice, which a list's
 * items take, and a list of the type that holds it, which would repeat its ids; undefined when a
 * member has no value.
 */
export function literalOf(type: TypeFacts, means: Means): Written | undefined {
  if (type.global !== undefined) return plain(GLOBALS[type.global]);
  if (type.constructs !== undefined) {
    if (type.constructs.name === 'File') return plain(FILE_SAMPLE);
    const args = inRow(type.constructs.params.map((param) => valueFor(param, means)));
    return args && { ...args, code: `new ${type.constructs.name}(${args.code})` };
  }
  const adds = (param: PropFacts): boolean =>
    means.full &&
    !isInitial(param) &&
    !isChoice(param) &&
    (type.family === '' || param.type.item?.family !== type.family);
  const given = paramsGiven(
    type.members ?? [],
    (param) => {
      if (param.nullable) return plain('null');
      // An object whose members are not read: some are required, as `{}` is no value of it.
      const unread = param.type.kinds.includes('object') ? plain('{} as never') : undefined;
      return valueFor(param, means) ?? unread;
    },
    (param) => (adds(param) ? valueFor(param, means) : undefined),
  );
  return given?.code === '' ? undefined : given;
}

/** A required prop's value as an expression, or undefined when its kinds have no value to write. */
function plainValue(facts: PropFacts, means: Means): Written | undefined {
  const prop = describeProp(facts);
  const { name, type } = facts;
  // An enum's member cannot be named in JSX: the one value every type takes is `never`.
  if (type.enumeration) return plain('undefined as never');
  if (prop.type === 'enum') {
    const value = enumValue(prop);
    return value === undefined ? undefined : plain(`"${value}"`);
  }
  // A type that says nothing takes words; a template literal its sample.
  if (type.unknown) return plain(`"${textOf(name)}"`);
  if (type.sample !== undefined) return plain(`"${type.sample}"`);
  if (type.number !== undefined) return plain(String(type.number));
  // A string beside a `Date` is what one is made of.
  if (type.constructs?.name === 'Date' && type.kinds.includes('string')) {
    return plain(`"${DATE_SAMPLE}"`);
  }
  if (prop.type === 'callback') {
    const answer = returned(facts, means);
    return { ...answer, code: `() => ${answer.code}` };
  }
  // A type that takes a tag takes it: React passes every prop on as an attribute, so the mark lands
  // and the tag's props type the children. A component type gets one that draws an element and
  // hands nothing on, as its own props may not be an element's attributes.
  if (prop.type === 'component') return plain(type.takesTag ? '"svg"' : '() => <svg />');
  // A string beside a Vue component is a tag too, and a `div` shows whatever slot it is given.
  if (type.takesTag) return plain('"div"');
  if (type.takesExotic) return plain('(() => <svg />) as never');
  if (type.takesStyle) return plain(`{ color: "${COLOR_SAMPLE}" }`);
  // What takes one value or a list of such values takes the one unless it is told otherwise.
  const isOneOrMore = (['string', 'number'] as const).some(
    (kind) => type.kinds.includes(kind) && type.item?.kinds.includes(kind),
  );
  const list = isOneOrMore ? undefined : listOf(facts, means);
  if (list !== undefined) return list;
  const byKind = kindValue(prop.type, name) ?? firstValue(type.kinds, name);
  if (byKind !== undefined) return plain(byKind);
  // The item is no array's here, but a record's: its one entry stands under the id every id is.
  const entry = itemOf(facts, means);
  if (entry !== undefined) return { ...entry, code: `{ id: ${entry.code} }` };
  if (type.takesEmpty && type.kinds.includes('object')) {
    return (means.full ? literalOf(type, means) : undefined) ?? plain('{}');
  }
  return type.element || type.takesElement ? plain(spanOf(name)) : undefined;
}

/** A value written from the type alone: by its kinds, else made by the module, else a literal. */
const valueFor = (facts: PropFacts, means: Means): Written | undefined =>
  plainValue(facts, means) ?? madeBy({ type: facts.type }, means) ?? literalOf(facts.type, means);

/** React's uncontrolled initial state, a flag: `defaultOpen`. */
const isInitial = (param: PropFacts): boolean =>
  /^default[A-Z]/.test(param.name) && propType(param.type).type === 'boolean';

/** A name an object literal takes with no quotes. */
const PLAIN_KEY = /^[A-Za-z_$][\w$]*$/;

/** What writes one param's value, undefined when it has none. */
type Giver = (param: PropFacts) => Written | undefined;

/**
 * The object of the params: `{ items: [] }`, '' with none. Each required one as `required` writes
 * it, undefined when it writes none, and each optional one `optional` writes a value for.
 */
function paramsGiven(params: PropFacts[], required: Giver, optional: Giver): Written | undefined {
  const args = params.flatMap((param) => {
    const value = (param.optional ? optional : required)(param);
    if (value === undefined && param.optional) return [];
    const key = PLAIN_KEY.test(param.name) ? param.name : JSON.stringify(param.name);
    return [value && { ...value, code: `${key}: ${value.code}` }];
  });
  const all = inRow(args);
  return all && (args.length === 0 ? all : { ...all, code: `{ ${all.code} }` });
}

/**
 * The call of a function (`maker`, a class with `new`): given its required params
 * (`maker({ items: [] })`), or its argument by its kind (`maker([])`), or nothing (`maker()`) when
 * there are none or the argument is optional, then each later required parameter by its kind;
 * undefined when a value is missing. A hook's required values are only what the module makes: it
 * may look up a name or an id, and one made up here would throw. The full example turns the
 * `default<X>` flags of the object it takes on, an optional one too, and writes its optional params
 * the module makes, each asserted `never` in a generic maker, as a value must not decide its type
 * parameters.
 */
function callOf(maker: ExportFacts, means: Means): Written | undefined {
  const { argument } = maker;
  // A maker is given nothing it makes itself, which ends a class that takes its own instance.
  const others = { ...means, makers: means.makers.filter((one) => one !== maker) };
  const needed: Giver = (param) => (isHook(maker) ? madeBy : valueFor)(param, others);
  const added: Giver = (param) => {
    if (!means.full) return undefined;
    if (isInitial(param)) return plain('true');
    // With its required values alone, or makers that take each other's would nest in every order.
    const value = madeBy(param, { ...others, full: false });
    // An optional value must not fix the type parameters of the call: `never` leaves them their defaults.
    return value && maker.generic === true ? { ...value, code: `${value.code} as never` } : value;
  };
  const options = (means.full && argument?.type.members) || [];
  const given =
    argument === null
      ? paramsGiven(maker.params, needed, added)
      : argument.optional
        ? (paramsGiven(options, (param) => valueFor(param, others), added) ?? plain(''))
        : needed(argument);
  const later = maker.rest.map(needed);
  // A required object, and a first parameter a later one follows, is written with no key too.
  const empty = maker.takesObject || later.length > 0;
  const args = inRow([given?.code === '' && empty ? plain('{}') : given, ...later]);
  // A generic maker called with nothing infers `unknown` for its type parameters: assert, as for a page's value.
  const unsure = maker.generic === true && args?.code === '' && !isHook(maker);
  return (
    args && {
      code: `${maker.constructs ? 'new ' : ''}${maker.name}(${args.code})${unsure ? ' as never' : ''}`,
      imports: [maker.name, ...args.imports],
    }
  );
}

/**
 * What the module makes a value with: a class whose instance fits, else a function that returns the
 * type's family, else a class of it, the first whose every required value is written.
 */
export function madeBy(
  { type: { family }, instances }: Pick<PropFacts, 'type' | 'instances'>,
  means: Means,
): Written | undefined {
  const { makers } = means;
  const making = makers.filter((one) => family !== '' && one.makes === family);
  for (const one of [
    ...makers.filter((maker) => instances?.includes(maker.name)),
    ...making.filter((maker) => !maker.constructs),
    ...making.filter((maker) => maker.constructs),
  ]) {
    const made = callOf(one, means);
    if (made !== undefined) return made;
  }
  return undefined;
}

/**
 * A function given as a prop or as `children`. One that returns a node or an element hands on what
 * it gets: a value to the component that requires a prop of its type (of several, the one named
 * most like the owner, then kit order; asserted, as the parameter may be optional), else an object
 * spread into the first component that declares its every member, else its name in a span. With no
 * takers it hands on nothing. Not covered: a value handed as a second parameter, and a component
 * that needs two of them.
 */
export function functionOf(prop: PropFacts, owner: string, takers: Takers, means: Means): Written {
  const { handed } = prop.type;
  const taker = (takers?.get(handed?.named ?? '') ?? [])
    .filter((one) => one.name !== owner)
    .sort((a, b) => commonPrefix(b.name, owner) - commonPrefix(a.name, owner))[0];
  if (taker !== undefined) {
    return {
      code: `(value) => <${taker.name} ${taker.prop}={value!}${taker.attrs} />`,
      imports: taker.imports,
    };
  }
  const spread = takers === null ? undefined : handed?.fits[0];
  if (spread !== undefined) {
    return { code: `(props) => <${spread} {...props} />`, imports: [spread] };
  }
  const answer = returned(prop, means);
  return { ...answer, code: `() => ${answer.code}` };
}

/** What a required prop gets; undefined when nothing here has a value for it. */
export function requiredOf(
  prop: PropFacts,
  owner: string,
  takers: Takers,
  means: Means,
): Written | undefined {
  if (propType(prop.type).type === 'callback') return functionOf(prop, owner, takers, means);
  const value = plainValue(prop, means);
  if (value !== undefined) return value;
  const fit = prop.fits?.[0];
  // A member of a value is imported by that value.
  if (fit !== undefined) return { code: fit, imports: fit.split('.').slice(0, 1) };
  const made = madeBy(prop, means) ?? literalOf(prop.type, means);
  // A union that may be a function returning a node or an element gets that function.
  if (made === undefined && draws(prop.type.returns)) return functionOf(prop, owner, takers, means);
  return made;
}
