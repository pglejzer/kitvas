// A component's default example: its required props filled by kind, its children as words, or the
// examples of its parts.

import type { DescribedComponent, DescribedExample, DescribedProp } from '../../described.ts';
import type { PropFacts, TypeKind } from '../../type-facts.ts';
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

/** The value a kind gets as a prop, as an expression; undefined when the kind has none to write. */
function valueOf(kind: DescribedProp['type'] | TypeKind, name: string): string | undefined {
  switch (kind) {
    case 'string':
    case 'node':
      return `"${inWords(name)}"`;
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

/** One attribute for a required prop, or undefined when its kind has no value to write. */
function attribute(prop: DescribedProp, returns: TypeKind[]): string | undefined {
  const { name } = prop;
  if (prop.type === 'enum') {
    const value = typeof prop.default === 'string' ? prop.default : prop.values?.[0];
    return value === undefined ? undefined : `${name}="${value}"`;
  }
  // A callback returns the value its one return kind gets, else nothing.
  const [only] = returns;
  const value =
    prop.type === 'callback'
      ? `() => ${(returns.length === 1 && only !== undefined ? valueOf(only, name) : undefined) ?? '{}'}`
      : valueOf(prop.type, name);
  if (value === undefined) return undefined;
  return value.startsWith('"') ? `${name}=${value}` : `${name}={${value}}`;
}

const isVoid = (props: PropFacts[]): boolean =>
  props.some((p) => p.fromReact && p.declaredBy.some((d) => VOID_ATTRIBUTES.includes(d)));

/** Its `children` is a node and it is no void element: it holds its parts' examples. */
export const nests = (props: PropFacts[]): boolean =>
  !isVoid(props) && props.some((p) => p.name === 'children' && propType(p.type).type === 'node');

/**
 * `props` are the component's props as the types give them, so a required one the description
 * leaves out (React's, a shared style prop) is filled too. `parts` are the examples of its parts,
 * in parts order, the null ones left out.
 */
export function exampleOf(
  component: DescribedComponent,
  props: PropFacts[],
  parts: DescribedExample[],
): DescribedExample | null {
  const attributes: string[] = [];
  for (const prop of props) {
    const skipped = prop.name === 'children' || component.styling.includes(prop.name);
    if (skipped || prop.optional) continue;
    const written = attribute(describeProp(prop), prop.type.returns);
    if (written === undefined) return null;
    attributes.push(written);
  }
  const slot = isVoid(props) ? undefined : props.find((p) => p.name === 'children');
  const takesNode = nests(props);
  if (slot !== undefined && !slot.optional && !takesNode) return null;
  const content =
    parts.length > 0
      ? parts.map((part) => part.code).join('')
      : takesNode
        ? inWords(component.name)
        : '';
  const head = `${component.name}${attributes.map((a) => ` ${a}`).join('')}`;
  return {
    title: 'Default',
    code: content === '' ? `<${head} />` : `<${head}>${content}</${component.name}>`,
    imports: [...new Set([component.name, ...parts.flatMap((part) => part.imports)])],
  };
}
