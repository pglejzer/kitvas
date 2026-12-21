// A component's default example: its required props filled by kind, its children as words, or the
// examples of its parts; and its pieces: alone, its opening tag and its bare element.

import type { DescribedComponent, DescribedExample, DescribedProp } from '../../described.ts';
import type { ExportFacts, PropFacts, TypeFacts, TypeKind } from '../../type-facts.ts';
import { isDeprecated, isHook } from './component.ts';
import { describeProp, propType } from './props.ts';
import type { Taker } from './takers.ts';
import { commonPrefix, inWords } from './words.ts';

/** React's attribute types of HTML's void elements: such an element has no content. */
const VOID_ATTRIBUTES = [
  'AreaHTMLAttributes',
  'BaseHTMLAttributes',
  'ColHTMLAttributes',
  'EmbedHTMLAttributes',
  'ImgHTMLAttributes',
  'InputHTMLAttributes',
  'LinkHTMLAttributes',
  'MetaHTMLAttributes',
  'SourceHTMLAttributes',
  'TrackHTMLAttributes',
];

/**
 * A small grey square as an SVG data URL: the sample of a required `src`, which HTML's attribute
 * would make the page fetch as a file that is not there. A sample, not a style, so its colour is raw.
 */
export const SRC_SAMPLE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='%23ccc'/%3E%3C/svg%3E";

/** A neutral grey: the sample of a required `color`, the name of a colour in CSS, HTML and SVG. */
export const COLOR_SAMPLE = '#ccc';

/** The text of a string by its name; a string that names an id is one word, the same everywhere. */
function textOf(name: string): string {
  if (name === 'src') return SRC_SAMPLE;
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

/** What a callback returns: its name in a span for a node or an element, else by its kinds. */
const returned = ({ returns }: TypeFacts, name: string): string =>
  returns === 'node' || returns === 'element' ? spanOf(name) : (firstValue(returns, name) ?? '{}');

/** An enum's value: its default, else its first. */
export const enumValue = (prop: DescribedProp): string | undefined =>
  typeof prop.default === 'string' ? prop.default : prop.values?.[0];

/** What its array or record holds, written by its type; undefined when it is not read or has no value. */
const itemOf = (facts: PropFacts): string | undefined =>
  facts.type.item && valueFor({ ...facts, tags: [], type: facts.type.item });

/** An array of one item; undefined for a type that is no array, or an item with no value. */
function listOf(facts: PropFacts): string | undefined {
  const item = facts.type.kinds.includes('array') ? itemOf(facts) : undefined;
  return item && `[${item}]`;
}

/**
 * The value of a class of TypeScript's lib, or a literal of the required members; undefined when a
 * member has no value, or for an element of the page, which no literal makes.
 */
function literalOf(type: TypeFacts): string | undefined {
  if (type.constructs !== undefined) {
    const args = type.constructs.params.map(valueFor);
    return args.includes(undefined) ? undefined : `new ${type.constructs.name}(${args.join(', ')})`;
  }
  if (type.global === 'element') return undefined;
  return paramsGiven(type.members ?? [], false, '{}') || undefined;
}

/** A value written from the type alone: by its kinds, else a class of the lib or a literal. */
const valueFor = (facts: PropFacts): string | undefined =>
  plainValue(facts) ?? literalOf(facts.type);

/** A required prop's value as an expression, or undefined when its kinds have no value to write. */
function plainValue(facts: PropFacts): string | undefined {
  const prop = describeProp(facts);
  const { name, type } = facts;
  // An enum's member cannot be named in JSX: the one value every type takes is `never`.
  if (type.enumeration) return 'undefined as never';
  if (prop.type === 'enum') {
    const value = enumValue(prop);
    return value === undefined ? undefined : `"${value}"`;
  }
  // A type that says nothing takes words; a template literal its sample.
  if (type.unknown) return kindValue('string', name);
  if (type.sample !== undefined) return `"${type.sample}"`;
  if (prop.type === 'callback') return `() => ${returned(type, name)}`;
  // A type that takes a tag takes it: React passes every prop on as an attribute, so the mark lands
  // and the tag's props type the children. A component type gets one that draws an element and
  // hands nothing on, as its own props may not be an element's attributes.
  if (prop.type === 'component') return type.takesTag ? '"svg"' : '() => <svg />';
  if (type.takesStyle) return `{ color: "${COLOR_SAMPLE}" }`;
  const byKind = listOf(facts) ?? kindValue(prop.type, name) ?? firstValue(type.kinds, name);
  if (byKind !== undefined) return byKind;
  // The item is no array's here, but a record's: its one entry stands under the id every id is.
  const entry = itemOf(facts);
  if (entry !== undefined) return `{ id: ${entry} }`;
  if (type.takesEmpty && type.kinds.includes('object')) return '{}';
  return type.element || type.takesElement ? spanOf(name) : undefined;
}

/** React's uncontrolled initial state, a flag: `defaultOpen`. */
const isInitial = (param: PropFacts): boolean =>
  /^default[A-Z]/.test(param.name) && propType(param.type).type === 'boolean';

/** A name an object literal takes with no quotes. */
const PLAIN_KEY = /^[A-Za-z_$][\w$]*$/;

/**
 * The object of the required params, by their kinds, one that holds null as null:
 * `{ items: [] }`, '' with none; undefined when one has no value. With `opened`, each optional
 * `default<X>` flag on too. `unread` is what an object whose members are not read gets.
 */
function paramsGiven(params: PropFacts[], opened: boolean, unread?: '{}'): string | undefined {
  const args: string[] = [];
  for (const param of params) {
    if (param.optional && !(opened && isInitial(param))) continue;
    const value = param.optional
      ? 'true'
      : param.nullable
        ? 'null'
        : (valueFor(param) ?? (param.type.kinds.includes('object') ? unread : undefined));
    if (value === undefined) return undefined;
    args.push(`${PLAIN_KEY.test(param.name) ? param.name : JSON.stringify(param.name)}: ${value}`);
  }
  return args.length === 0 ? '' : `{ ${args.join(', ')} }`;
}

/** An expression with the names of the package it uses. */
type Written = { code: string; imports: string[] };

/**
 * The call of a function (`maker`, a class with `new`): given its required params
 * (`maker({ items: [] })`), or its argument by its kind (`maker([])`), or nothing (`maker()`) when
 * there are none or the argument is optional, then each later required parameter by its kind;
 * undefined when a value is missing. `opened` turns the flags of `paramsGiven` on in the object it
 * takes, an optional one too.
 */
function callOf(maker: ExportFacts, opened: boolean): Written | undefined {
  const { argument } = maker;
  const given =
    argument === null
      ? paramsGiven(maker.params, opened)
      : argument.optional
        ? opened
          ? (paramsGiven(argument.type.members ?? [], true) ?? '')
          : ''
        : valueFor(argument);
  const later = maker.rest.map(valueFor);
  if (given === undefined || later.includes(undefined)) return undefined;
  // A later parameter needs the first one written: an object with no required key is `{}`.
  const args = given === '' && later.length > 0 ? ['{}', ...later] : [given, ...later];
  const call = `${maker.name}(${args.filter((one) => one !== '').join(', ')})`;
  return { code: maker.constructs ? `new ${call}` : call, imports: [maker.name] };
}

/** React names it a hook, and it takes a required argument, which no rule here gives a hook. */
const isAskingHook = (maker: ExportFacts): boolean =>
  isHook(maker) &&
  (maker.params.some((param) => !param.optional) ||
    maker.argument?.optional === false ||
    maker.rest.length > 0);

/**
 * What the module makes a prop's value with: a class whose instance fits, else a function that
 * returns the type's family, the first whose every required value is written.
 */
function madeBy(prop: PropFacts, makers: ExportFacts[], opened: boolean): Written | undefined {
  const { family } = prop.type;
  return [
    ...makers.filter((one) => prop.instances?.includes(one.name)),
    ...makers.filter((one) => family !== '' && one.makes === family && !isAskingHook(one)),
  ]
    .map((one) => callOf(one, opened))
    .find((made) => made !== undefined);
}

/**
 * A function given as a prop or as `children`. One that returns a node or an element hands on what
 * it gets: a value to the component that requires a prop of its type (of several, the one named
 * most like the owner, then kit order), else an object spread into the first component that
 * declares its every member, else its name in a span. Not covered: a value handed as a second
 * parameter, and a component that needs two of them.
 */
function functionOf(
  type: TypeFacts,
  name: string,
  owner: string,
  takers: Map<string, Taker[]>,
): Written {
  const taker = (takers.get(type.handed?.named ?? '') ?? [])
    .filter((one) => one.name !== owner)
    .sort((a, b) => commonPrefix(b.name, owner) - commonPrefix(a.name, owner))[0];
  if (taker !== undefined) {
    return {
      code: `(value) => <${taker.name} ${taker.prop}={value}${taker.attrs} />`,
      imports: taker.imports,
    };
  }
  const spread = type.handed?.fits[0];
  return spread === undefined
    ? { code: `() => ${returned(type, name)}`, imports: [] }
    : { code: `(props) => <${spread} {...props} />`, imports: [spread] };
}

const isVoid = (props: PropFacts[]): boolean =>
  props.some((p) => p.fromReact && p.declaredBy.some((d) => VOID_ATTRIBUTES.includes(d)));

/**
 * Its `children` is a node not marked deprecated, and it is no void element: it holds its parts'
 * examples.
 */
export const nests = (props: PropFacts[]): boolean =>
  !isVoid(props) &&
  props.some(
    (p) => p.name === 'children' && propType(p.type).type === 'node' && !isDeprecated(p.tags),
  );

/**
 * Its `children` is a node, an element or takes one, deprecated or not (deprecated children still
 * render), and it is no void element: it holds an element, though it may nest no part.
 */
const holdsElement = (props: PropFacts[]): boolean =>
  !isVoid(props) &&
  props.some(
    (p) => p.name === 'children' && (p.type.node || p.type.element || p.type.takesElement),
  );

/** What a required prop gets; undefined when nothing here has a value for it. */
function requiredOf(
  prop: PropFacts,
  owner: string,
  makers: ExportFacts[],
  takers: Map<string, Taker[]>,
  full: boolean,
): Written | undefined {
  const { name, type } = prop;
  if (propType(type).type === 'callback') return functionOf(type, name, owner, takers);
  const plain = plainValue(prop);
  if (plain !== undefined) return { code: plain, imports: [] };
  const fit = prop.fits?.[0];
  if (fit !== undefined) return { code: fit, imports: [fit] };
  const made = madeBy(prop, makers, full);
  if (made !== undefined) return made;
  const literal = literalOf(type);
  return literal === undefined ? undefined : { code: literal, imports: [] };
}

/**
 * What an optional prop gets in the full example, never one of React's: a function that returns
 * its node or element (a render prop, which code calls; never an event handler), the body of the
 * page for an element of it, what its module makes, an array of one item or a literal.
 */
function extraOf(
  prop: PropFacts,
  owner: string,
  makers: ExportFacts[],
  takers: Map<string, Taker[]>,
): Written | undefined {
  const { type } = prop;
  if (prop.fromReact) return undefined;
  if (type.kinds.includes('callable') && (type.returns === 'node' || type.returns === 'element')) {
    return functionOf(type, prop.name, owner, takers);
  }
  if (type.global !== undefined) {
    const body = 'document.body';
    return { code: type.global === 'ref' ? `{ current: ${body} }` : body, imports: [] };
  }
  const made = madeBy(prop, makers, true);
  if (made !== undefined) return made;
  const data = listOf(prop) ?? literalOf(type);
  return data === undefined ? undefined : { code: data, imports: [] };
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
  for (const prop of props) {
    if (prop.name === 'children' || (prop.optional && !full)) continue;
    const written = prop.optional
      ? extraOf(prop, name, makers, takers)
      : requiredOf(prop, name, makers, takers, full);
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

/**
 * `props` are the component's props as the types give them, so a required one the description
 * leaves out (React's, a styling prop, a shared style prop) is filled too. `parts` are the
 * examples of its parts, in parts order, the null ones left out. `makers` are the functions and
 * classes of its module that make a value, `takers` the components a render function hands its
 * value to, by that value's type. `full` writes the optional props of `extraOf` too.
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
  const head = headOf(name, props, makers, takers, full);
  if (head === null) return null;
  // Required children are written whatever the element: words when they take a string, a function
  // for a function, two elements for an array, one otherwise. Optional ones only where it nests.
  const slot = props.find((p) => p.name === 'children' && !p.optional);
  const needs = slot === undefined ? undefined : propType(slot.type).type;
  const drawn =
    slot !== undefined && needs === 'callback'
      ? functionOf(slot.type, name, name, takers)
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
 * not required and its example writes content; `full`, `alone` with what `extraOf` adds, null when
 * that is nothing, and its `<head>`.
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
  const fullHead = headOf(name, props, makers, takers, true);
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
