// A component's default example: its required props filled by kind, its children as words, or the
// examples of its parts; and its pieces: alone, its opening tag and its bare element.

import type { DescribedComponent, DescribedExample, DescribedProp } from '../../described.ts';
import type { ExportFacts, PropFacts, TypeFacts, TypeKind } from '../../type-facts.ts';
import { isDeprecated } from './component.ts';
import { describeProp, propType } from './props.ts';
import { inWords } from './words.ts';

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
const SRC_SAMPLE =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='8' height='8'%3E%3Crect width='8' height='8' fill='%23ccc'/%3E%3C/svg%3E";

/** The value a kind gets as a prop, as an expression; undefined when the kind has none to write. */
function kindValue(kind: DescribedProp['type'] | TypeKind, name: string): string | undefined {
  switch (kind) {
    case 'string':
    case 'node':
      return `"${name === 'src' ? SRC_SAMPLE : inWords(name)}"`;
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

/** What a callback returns: null for a node, an element for an element, else by its kinds. */
function returned(returns: TypeFacts['returns'], name: string): string {
  if (returns === 'node') return 'null';
  if (returns === 'element') return '<span />';
  return firstValue(returns, name) ?? '{}';
}

/** An enum's value: its default, else its first. */
export const enumValue = (prop: DescribedProp): string | undefined =>
  typeof prop.default === 'string' ? prop.default : prop.values?.[0];

/** A required prop's value as an expression, or undefined when its kind has no value to write. */
function valueFor(prop: DescribedProp, type: TypeFacts): string | undefined {
  const { name } = prop;
  if (prop.type === 'enum') {
    const value = enumValue(prop);
    return value === undefined ? undefined : `"${value}"`;
  }
  // A type that says nothing takes `undefined`; a template literal its sample.
  if (type.unknown) return 'undefined';
  if (type.sample !== undefined) return `"${type.sample}"`;
  if (prop.type === 'callback') return `() => ${returned(type.returns, name)}`;
  return (
    kindValue(prop.type, name) ??
    firstValue(type.kinds, name) ??
    (type.takesEmpty && type.kinds.includes('object') ? '{}' : undefined)
  );
}

/** The object of the required params, by their kinds: `{ items: [] }`, '' with none. */
function paramsGiven(params: PropFacts[]): string | undefined {
  const args: string[] = [];
  for (const param of params) {
    if (param.optional) continue;
    const value = valueFor(describeProp(param), param.type);
    if (value === undefined) return undefined;
    args.push(`${param.name}: ${value}`);
  }
  return args.length === 0 ? '' : `{ ${args.join(', ')} }`;
}

/**
 * The call of the module's function that returns the type's family: given its required params
 * (`maker({ items: [] })`), or its argument by its kind (`maker([])`), or nothing (`maker()`) when
 * there are none or the argument is optional; undefined when no function makes it or a value is
 * missing.
 */
function madeBy(
  type: TypeFacts,
  makers: ExportFacts[],
): { code: string; maker: string } | undefined {
  const maker = makers.find((one) => one.makes === type.family);
  if (maker === undefined) return undefined;
  const { argument } = maker;
  const given =
    argument === null
      ? paramsGiven(maker.params)
      : argument.optional
        ? ''
        : valueFor(describeProp(argument), argument.type);
  if (given === undefined) return undefined;
  return { code: `${maker.name}(${given})`, maker: maker.name };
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
 * The name and its required attributes, a prop no kind fills made by its module's function, with
 * the functions it calls; null when one has no value to write.
 */
function headOf(
  component: DescribedComponent,
  props: PropFacts[],
  makers: ExportFacts[],
): { text: string; makers: string[] } | null {
  const attributes: string[] = [];
  const used: string[] = [];
  for (const prop of props) {
    if (prop.name === 'children' || prop.optional) continue;
    const value = valueFor(describeProp(prop), prop.type);
    const made = value === undefined ? madeBy(prop.type, makers) : undefined;
    const written = value ?? made?.code;
    if (written === undefined) return null;
    if (made !== undefined) used.push(made.maker);
    const { name } = prop;
    attributes.push(written.startsWith('"') ? `${name}=${written}` : `${name}={${written}}`);
  }
  return { text: `${component.name}${attributes.map((a) => ` ${a}`).join('')}`, makers: used };
}

/**
 * `props` are the component's props as the types give them, so a required one the description
 * leaves out (React's, a styling prop, a shared style prop) is filled too. `parts` are the
 * examples of its parts, in parts order, the null ones left out. `makers` are the functions of
 * its module that make a value of a family, no hook among them.
 */
export function exampleOf(
  component: DescribedComponent,
  props: PropFacts[],
  parts: DescribedExample[],
  makers: ExportFacts[],
): DescribedExample | null {
  const head = headOf(component, props, makers);
  if (head === null) return null;
  // Required children are written whatever the element: words when they take a string, a render
  // function none, two elements for an array, one otherwise. Optional ones only where it nests.
  const slot = props.find((p) => p.name === 'children' && !p.optional);
  const needs = slot === undefined ? undefined : propType(slot.type).type;
  if (needs === 'callback') return null;
  const words = slot !== undefined && (slot.type.node || slot.type.kinds.includes('string'));
  const content =
    parts.length > 0
      ? parts.map((part) => part.code).join('')
      : nests(props) || words
        ? inWords(component.name)
        : needs === undefined
          ? ''
          : needs === 'array'
            ? '<span /><span />'
            : '<span />';
  return {
    title: 'Default',
    code: content === '' ? `<${head.text} />` : `<${head.text}>${content}</${component.name}>`,
    imports: [
      ...new Set([component.name, ...head.makers, ...parts.flatMap((part) => part.imports)]),
    ],
  };
}

/**
 * Its example holding no part; `<head>`, what wraps another example, where it holds an element
 * (its children a node, or required); `<head />` where its children are not required and its
 * example writes content.
 */
export function piecesOf(
  component: DescribedComponent,
  props: PropFacts[],
  makers: ExportFacts[],
): Pick<DescribedComponent, 'alone' | 'opening' | 'bare'> {
  const alone = exampleOf(component, props, [], makers);
  const head = headOf(component, props, makers);
  if (alone === null || head === null) return { alone, opening: null, bare: null };
  const required = props.some((p) => p.name === 'children' && !p.optional);
  const bare = `<${head.text} />`;
  return {
    alone,
    opening: nests(props) || required ? `<${head.text}>` : null,
    bare: required || alone.code === bare ? null : { ...alone, code: bare },
  };
}
