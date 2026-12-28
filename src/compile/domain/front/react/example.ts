// A component's default example: its required props filled by kind, its children as words, or the
// examples of its parts; and its pieces: alone, its opening tag and its bare element. The values
// are written by `values.ts`.

import type { DescribedComponent, DescribedExample } from '../../described.ts';
import type { ExportFacts, PropFacts, TypeFacts } from '../../type-facts.ts';
import { holdsElement, nests } from './children.ts';
import { isForm, isSlot, propType } from './props.ts';
import {
  draws,
  firstValue,
  functionOf,
  keyedSpan,
  listOf,
  literalOf,
  madeBy,
  plain,
  requiredOf,
  type Takers,
  type Written,
} from './values.ts';
import { inWords } from './words.ts';

/** It takes a string or a number and nothing else, and names no value. */
const isPlain = ({ literals, kinds, unknown }: TypeFacts): boolean =>
  !unknown &&
  literals.length === 0 &&
  kinds.every((kind) => kind === 'string' || kind === 'number');

/**
 * What an optional prop gets in the full example, never one of React's: a function that returns
 * its node or element (a render prop, which code calls; never an event handler), an element where
 * it takes one, what its module makes, an array of its items, what the page holds or a literal, or
 * its plain string or number.
 */
function extraOf(
  prop: PropFacts,
  owner: string,
  takers: Takers,
  means: { makers: ExportFacts[]; full: boolean },
): Written | undefined {
  const { name, type } = prop;
  if (prop.fromReact || isForm(name)) return undefined;
  if (draws(type.returns)) return functionOf(prop, owner, takers, means);
  if (isSlot(type)) return plain(keyedSpan(name));
  // An optional object holds its required members alone.
  const value =
    madeBy(prop, means) ?? listOf(prop, means) ?? literalOf(type, { ...means, full: false });
  if (value !== undefined) return value;
  const text = isPlain(type) ? firstValue(type.kinds, name) : undefined;
  return text === undefined ? undefined : plain(text);
}

/**
 * An optional prop whose value a component may show: a node or an element, given or returned, or a
 * list of objects or of words. A list that may hold numbers is a value or a set of keys, and one
 * beside a plain string or number a value or a class. Not covered: a set of keys that are strings
 * only.
 */
function isContent({ optional, type }: PropFacts): boolean {
  if (!optional) return false;
  if (draws(type.returns) || isSlot(type)) return true;
  const { kinds, item } = type;
  if (item === undefined || !kinds.includes('array')) return false;
  if (kinds.includes('string') || kinds.includes('number')) return false;
  return (
    item.node ||
    (item.kinds.some((kind) => kind === 'object' || kind === 'string') &&
      !item.kinds.some((kind) => kind === 'number' || kind === 'boolean'))
  );
}

/**
 * The name and its required attributes, with the names of the package they use; null when one has
 * no value to write. With `full`, the optional props `extraOf` fills too.
 */
export function headOf(
  name: string,
  props: PropFacts[],
  makers: ExportFacts[],
  takers: Takers,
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
 * value to, by that value's type (null: it hands on nothing). `full` writes the optional props of
 * `extraOf` that the description has (never a shared style prop it leaves out) too, and children
 * that may be a render function as one.
 */
export function exampleOf(
  component: DescribedComponent,
  props: PropFacts[],
  parts: DescribedExample[],
  makers: ExportFacts[],
  takers: Takers,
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

/** `prop`, a required one that takes a function beside another kind as that function alone. */
const asFunction = (prop: PropFacts): PropFacts =>
  prop.optional ||
  prop.name === 'children' ||
  prop.type.elementType ||
  !prop.type.kinds.includes('callable')
    ? prop
    : {
        ...prop,
        type: { ...prop.type, kinds: ['callable'], literals: [], node: false, element: false },
      };

/**
 * Its example holding no part; `<head>`, what wraps another example, where it holds an element
 * (its children a node, one that takes an element, or required); `<head />` where its children are
 * not required and its example writes content; `full`, `alone` with what `extraOf` adds for the
 * optional props its description has, null when that is nothing, and its `<head>`; `content`, those
 * attributes of `isContent` alone, the first of names that count up, omitted when there are none; `last`, the
 * component written from its types alone, with no value a function of the module makes and its
 * render functions handing nothing on: with its required props, then with
 * the optional ones too (null ones left out, a second equal to the first left out); `called`,
 * `alone` with the functions of `asFunction`, omitted when that changes nothing.
 */
export function piecesOf(
  component: DescribedComponent,
  props: PropFacts[],
  makers: ExportFacts[],
  takers: Takers,
): Pick<
  DescribedComponent,
  'alone' | 'opening' | 'bare' | 'full' | 'content' | 'fullOpening' | 'last' | 'called'
> {
  const { name } = component;
  const alone = exampleOf(component, props, [], makers, takers);
  const functions = exampleOf(component, props.map(asFunction), [], makers, takers);
  const called = functions === null || functions.code === alone?.code ? {} : { called: functions };
  const head = headOf(name, props, makers, takers, false);
  const filled = exampleOf(component, props, [], makers, takers, true);
  const own = writable(component, props);
  const fullHead = headOf(name, own, makers, takers, true);
  const contents = own.filter(isContent).map((p) => ({ ...p, name: p.first ?? p.name }));
  const shown = headOf(name, contents, makers, takers, true);
  const lastOf = (written: PropFacts[]): DescribedExample | null =>
    exampleOf(component, written, [], [], null, true);
  const required = lastOf(props.filter((p) => !p.optional));
  const everything = lastOf(props);
  const last = [
    ...(required === null ? [] : [required]),
    ...(everything === null || everything.code === required?.code ? [] : [everything]),
  ];
  if (alone === null || head === null || filled === null || fullHead === null) {
    return { alone, opening: null, bare: null, full: null, fullOpening: null, last, ...called };
  }
  const hasChildren = props.some((p) => p.name === 'children' && !p.optional);
  const wraps = hasChildren || holdsElement(props);
  const bare = `<${head.text} />`;
  const adds = filled.code !== alone.code;
  return {
    alone,
    full: adds ? filled : null,
    ...(shown === null || shown.text === name
      ? {}
      : { content: { attrs: shown.text.slice(name.length), imports: shown.imports } }),
    opening: wraps ? `<${head.text}>` : null,
    fullOpening: wraps && adds ? `<${fullHead.text}>` : null,
    bare: hasChildren || alone.code === bare ? null : { ...alone, code: bare },
    last,
    ...called,
  };
}
