// A component's default example: its required props filled by kind, its children as words, or the
// examples of its parts; and its pieces: alone, its opening tag and its bare element.

import type { DescribedComponent, DescribedExample, DescribedProp } from '../../described.ts';
import type { ExportFacts, PropFacts, TypeFacts, TypeKind } from '../../type-facts.ts';
import { holdsElement, nests } from './children.ts';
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

/** The text of a string by its name; a string that names an id is one word, the same everywhere. */
function textOf(name: string): string {
  if (name === 'src' || name.endsWith('Src')) return SRC_SAMPLE;
  if (name === 'color') return COLOR_SAMPLE;
  return name === 'id' || name.endsWith('Id') ? 'id' : inWords(name);
}

/** The value a kind gets as a prop, as an expression; undefined when the kind has none to write. */
function kindValue(kind: DescribedProp['type'] | TypeKind, name: string): string | undefined {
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
const firstValue = (kinds: TypeKind[], name: string): string | undefined =>
  kinds.map((kind) => kindValue(kind, name)).find((value) => value !== undefined);

/** An element holding the name in words. */
const spanOf = (name: string): string => `<span>${inWords(name)}</span>`;

/** An expression with the names of the package it uses. */
type Written = { code: string; imports: string[] };

/** What a value is written with: the makers of its module, and whether it is the full example's. */
type Means = { makers: ExportFacts[]; full: boolean };

const plain = (code: string): Written => ({ code, imports: [] });

/** Values in a row, an empty one left out; undefined when one is missing. */
function inRow(values: (Written | undefined)[]): Written | undefined {
  const written = values.filter((one) => one !== undefined);
  if (written.length < values.length) return undefined;
  return {
    code: written.flatMap(({ code }) => (code === '' ? [] : [code])).join(', '),
    imports: written.flatMap((one) => one.imports),
  };
}

const draws = (returns: TypeFacts['returns']): returns is 'node' | 'element' =>
  returns === 'node' || returns === 'element';

/**
 * What a callback returns: its name in a span for a node or an element, with a key in the full
 * example, as a list may call it for each item; else by its kinds, else the object it gives.
 */
function returned(facts: PropFacts, means: Means): Written {
  const { returns, result } = facts.type;
  if (draws(returns)) {
    const words = inWords(facts.name);
    return plain(means.full ? `<span key="${words}">${words}</span>` : spanOf(facts.name));
  }
  const value = firstValue(returns, facts.name);
  if (value !== undefined) return plain(value);
  if (!returns.includes('object')) return plain('{}');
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
 * An array of one item, in the full example of each of `itemsOf` written differently; undefined for
 * a type that is no array, or an item with no value.
 */
function listOf(facts: PropFacts, means: Means): Written | undefined {
  const { kinds, item } = facts.type;
  if (!kinds.includes('array') || item === undefined) return undefined;
  const items = (means.full ? itemsOf(item) : [item]).map((type) =>
    valueFor({ ...facts, tags: [], type }, means),
  );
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
 * items take; undefined when a member has no value.
 */
function literalOf(type: TypeFacts, means: Means): Written | undefined {
  if (type.global !== undefined) return plain(GLOBALS[type.global]);
  if (type.constructs !== undefined) {
    const args = inRow(type.constructs.params.map((param) => valueFor(param, means)));
    return args && { ...args, code: `new ${type.constructs.name}(${args.code})` };
  }
  const adds = (param: PropFacts): boolean => !isInitial(param) && !isChoice(param);
  const given = paramsGiven(type.members ?? [], means, adds, '{}');
  return given?.code === '' ? undefined : given;
}

/** A value written from the type alone: by its kinds, else made by the module, else a literal. */
const valueFor = (facts: PropFacts, means: Means): Written | undefined =>
  plainValue(facts, means) ?? madeBy({ type: facts.type }, means) ?? literalOf(facts.type, means);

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
  if (prop.type === 'callback') {
    const answer = returned(facts, means);
    return { ...answer, code: `() => ${answer.code}` };
  }
  // A type that takes a tag takes it: React passes every prop on as an attribute, so the mark lands
  // and the tag's props type the children. A component type gets one that draws an element and
  // hands nothing on, as its own props may not be an element's attributes.
  if (prop.type === 'component') return plain(type.takesTag ? '"svg"' : '() => <svg />');
  if (type.takesExotic) return plain('(() => <svg />) as never');
  if (type.takesStyle) return plain(`{ color: "${COLOR_SAMPLE}" }`);
  const list = listOf(facts, means);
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

/** React's uncontrolled initial state, a flag: `defaultOpen`. */
const isInitial = (param: PropFacts): boolean =>
  /^default[A-Z]/.test(param.name) && propType(param.type).type === 'boolean';

/** A name an object literal takes with no quotes. */
const PLAIN_KEY = /^[A-Za-z_$][\w$]*$/;

/**
 * The object of the required params, by their kinds, one that holds null as null:
 * `{ items: [] }`, '' with none; undefined when one has no value. In the full example each optional
 * one `adds` takes too, a `default<X>` flag on. `unread` is what an object whose members are not
 * read gets.
 */
function paramsGiven(
  params: PropFacts[],
  means: Means,
  adds: (param: PropFacts) => boolean,
  unread?: '{}',
): Written | undefined {
  const args = params
    .filter((param) => !param.optional || (means.full && adds(param)))
    .map((param) => {
      const rest =
        unread !== undefined && param.type.kinds.includes('object') ? plain(unread) : undefined;
      const value = param.optional
        ? isInitial(param)
          ? plain('true')
          : valueFor(param, means)
        : param.nullable
          ? plain('null')
          : (valueFor(param, means) ?? rest);
      const key = PLAIN_KEY.test(param.name) ? param.name : JSON.stringify(param.name);
      return value && { ...value, code: `${key}: ${value.code}` };
    });
  const all = inRow(args);
  return all && (args.length === 0 ? all : { ...all, code: `{ ${all.code} }` });
}

/**
 * The call of a function (`maker`, a class with `new`): given its required params
 * (`maker({ items: [] })`), or its argument by its kind (`maker([])`), or nothing (`maker()`) when
 * there are none or the argument is optional, then each later required parameter by its kind;
 * undefined when a value is missing. The full example turns the `default<X>` flags of the object it
 * takes on, an optional one too.
 */
function callOf(maker: ExportFacts, means: Means): Written | undefined {
  const { argument } = maker;
  // A maker is given nothing it makes itself, which ends a class that takes its own instance.
  const others = { ...means, makers: means.makers.filter((one) => one !== maker) };
  const options = (means.full && argument?.type.members) || [];
  const given =
    argument === null
      ? paramsGiven(maker.params, others, isInitial)
      : argument.optional
        ? (paramsGiven(options, others, isInitial) ?? plain(''))
        : valueFor(argument, others);
  const later = maker.rest.map((param) => valueFor(param, others));
  // A later parameter needs the first one written: an object with no required key is `{}`.
  const args = inRow([given?.code === '' && later.length > 0 ? plain('{}') : given, ...later]);
  return (
    args && {
      code: `${maker.constructs ? 'new ' : ''}${maker.name}(${args.code})`,
      imports: [maker.name, ...args.imports],
    }
  );
}

/** React names it a hook, and it takes a required argument, which no rule here gives a hook. */
const isAskingHook = (maker: ExportFacts): boolean =>
  isHook(maker) &&
  (maker.params.some((param) => !param.optional) ||
    maker.argument?.optional === false ||
    maker.rest.length > 0);

/**
 * What the module makes a value with: a class whose instance fits, else a function that returns the
 * type's family, else a class of it, the first whose every required value is written.
 */
function madeBy(
  { type: { family }, instances }: Pick<PropFacts, 'type' | 'instances'>,
  means: Means,
): Written | undefined {
  const { makers } = means;
  const making = makers.filter(
    (one) => family !== '' && one.makes === family && !isAskingHook(one),
  );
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
 * spread into the first component that declares its every member, else its name in a span. Not
 * covered: a value handed as a second parameter, and a component that needs two of them.
 */
function functionOf(
  prop: PropFacts,
  owner: string,
  takers: Map<string, Taker[]>,
  means: Means,
): Written {
  const { handed } = prop.type;
  const taker = (takers.get(handed?.named ?? '') ?? [])
    .filter((one) => one.name !== owner)
    .sort((a, b) => commonPrefix(b.name, owner) - commonPrefix(a.name, owner))[0];
  if (taker !== undefined) {
    return {
      code: `(value) => <${taker.name} ${taker.prop}={value!}${taker.attrs} />`,
      imports: taker.imports,
    };
  }
  const spread = handed?.fits[0];
  if (spread !== undefined) {
    return { code: `(props) => <${spread} {...props} />`, imports: [spread] };
  }
  const answer = returned(prop, means);
  return { ...answer, code: `() => ${answer.code}` };
}

/** What a required prop gets; undefined when nothing here has a value for it. */
function requiredOf(
  prop: PropFacts,
  owner: string,
  takers: Map<string, Taker[]>,
  means: Means,
): Written | undefined {
  if (propType(prop.type).type === 'callback') return functionOf(prop, owner, takers, means);
  const value = plainValue(prop, means);
  if (value !== undefined) return value;
  const fit = prop.fits?.[0];
  // A member of a value is imported by that value.
  if (fit !== undefined) return { code: fit, imports: fit.split('.').slice(0, 1) };
  return madeBy(prop, means) ?? literalOf(prop.type, means);
}

/** It takes a string or a number and nothing else, and names no value. */
const isPlain = ({ literals, kinds, unknown }: TypeFacts): boolean =>
  !unknown &&
  literals.length === 0 &&
  kinds.every((kind) => kind === 'string' || kind === 'number');

/**
 * What an optional prop gets in the full example, never one of React's: a function that returns
 * its node or element (a render prop, which code calls; never an event handler), what its module
 * makes, an array of its items, what the page holds or a literal, or its plain string or number.
 */
function extraOf(
  prop: PropFacts,
  owner: string,
  takers: Map<string, Taker[]>,
  means: Means,
): Written | undefined {
  const { name, type } = prop;
  if (prop.fromReact) return undefined;
  if (draws(type.returns)) return functionOf(prop, owner, takers, means);
  // An optional object holds its required members alone.
  const value =
    madeBy(prop, means) ?? listOf(prop, means) ?? literalOf(type, { ...means, full: false });
  if (value !== undefined) return value;
  const text = isPlain(type) ? firstValue(type.kinds, name) : undefined;
  return text === undefined ? undefined : plain(text);
}

/**
 * The name and its required attributes, with the names of the package they use; null when one has
 * no value to write. With `full`, the optional props `extraOf` fills too.
 */
export function headOf(
  name: string,
  props: PropFacts[],
  makers: ExportFacts[],
  takers: Map<string, Taker[]>,
  full: boolean,
): { text: string; imports: string[] } | null {
  let text = name;
  const imports: string[] = [];
  const means = { makers, full };
  for (const prop of props) {
    if (prop.name === 'children' || (prop.optional && !full)) continue;
    const written = prop.optional
      ? extraOf(prop, name, takers, means)
      : requiredOf(prop, name, takers, means);
    if (written === undefined) {
      if (prop.optional) continue;
      return null;
    }
    const { code } = written;
    text += code.startsWith('"') ? ` ${prop.name}=${code}` : ` ${prop.name}={${code}}`;
    imports.push(...written.imports);
  }
  return { text, imports };
}

/** The props a head may write: each required one, whoever declares it, and each optional one the component's description has. */
const writable = (component: DescribedComponent, props: PropFacts[]): PropFacts[] =>
  props.filter((p) => !p.optional || component.props.some((q) => q.name === p.name));

/**
 * `props` are the component's props as the types give them, so a required one the description
 * leaves out (React's, a styling prop, a shared style prop) is filled too. `parts` are the
 * examples of its parts, in parts order, the null ones left out. `makers` are the functions and
 * classes of its module that make a value, `takers` the components a render function hands its
 * value to, by that value's type. `full` writes the optional props of `extraOf` that the
 * description has (never a shared style prop it leaves out) too, and children that may be a
 * render function as one.
 */
export function exampleOf(
  component: DescribedComponent,
  props: PropFacts[],
  parts: DescribedExample[],
  makers: ExportFacts[],
  takers: Map<string, Taker[]>,
  full = false,
): DescribedExample | null {
  const { name } = component;
  const head = headOf(name, writable(component, props), makers, takers, full);
  if (head === null) return null;
  // Required children are written whatever the element: words when they take a string, a function
  // for a function, two elements for an array, one otherwise. Optional ones only where it nests.
  const slot = props.find((p) => p.name === 'children' && !p.optional);
  const needs = slot === undefined ? undefined : propType(slot.type).type;
  const drawn =
    slot !== undefined && (needs === 'callback' || (full && draws(slot.type.returns)))
      ? functionOf({ ...slot, name }, name, takers, { makers, full })
      : undefined;
  const words = slot !== undefined && (slot.type.node || slot.type.kinds.includes('string'));
  const content =
    parts.length > 0
      ? parts.map((part) => part.code).join('')
      : drawn !== undefined
        ? `{${drawn.code}}`
        : nests(props) || words
          ? inWords(name)
          : needs === undefined
            ? ''
            : needs === 'array'
              ? '<span /><span />'
              : '<span />';
  return {
    title: 'Default',
    code: content === '' ? `<${head.text} />` : `<${head.text}>${content}</${name}>`,
    imports: [
      ...new Set([
        name,
        ...head.imports,
        ...(drawn?.imports ?? []),
        ...parts.flatMap((part) => part.imports),
      ]),
    ],
  };
}

/**
 * Its example holding no part; `<head>`, what wraps another example, where it holds an element
 * (its children a node, one that takes an element, or required); `<head />` where its children are
 * not required and its example writes content; `full`, `alone` with what `extraOf` adds for the
 * optional props its description has, null when that is nothing, and its `<head>`.
 */
export function piecesOf(
  component: DescribedComponent,
  props: PropFacts[],
  makers: ExportFacts[],
  takers: Map<string, Taker[]>,
): Pick<DescribedComponent, 'alone' | 'opening' | 'bare' | 'full' | 'fullOpening'> {
  const { name } = component;
  const alone = exampleOf(component, props, [], makers, takers);
  const head = headOf(name, props, makers, takers, false);
  const filled = exampleOf(component, props, [], makers, takers, true);
  const fullHead = headOf(name, writable(component, props), makers, takers, true);
  if (alone === null || head === null || filled === null || fullHead === null) {
    return { alone, opening: null, bare: null, full: null, fullOpening: null };
  }
  const required = props.some((p) => p.name === 'children' && !p.optional);
  const wraps = required || holdsElement(props);
  const bare = `<${head.text} />`;
  const adds = filled.code !== alone.code;
  return {
    alone,
    full: adds ? filled : null,
    opening: wraps ? `<${head.text}>` : null,
    fullOpening: wraps && adds ? `<${fullHead.text}>` : null,
    bare: required || alone.code === bare ? null : { ...alone, code: bare },
  };
}
