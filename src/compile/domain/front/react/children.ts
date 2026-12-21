// What a component's `children` hold, by their type and by HTML's void elements.

import type { PropFacts } from '../../type-facts.ts';
import { isDeprecated } from './component.ts';
import { propType } from './props.ts';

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
export const holdsElement = (props: PropFacts[]): boolean =>
  !isVoid(props) &&
  props.some(
    (p) => p.name === 'children' && (p.type.node || p.type.element || p.type.takesElement),
  );
