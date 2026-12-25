// React's elements as Vue's nodes. A Vue component may look at the types of its children, or add a
// class or a listener to them, so what can be a real node is one; the rest is held as it was made.

import { isValidElement, type ReactElement, Fragment as ReactFragment } from 'react';
import { type ComponentOptions, createVNode, Fragment, type VNode } from 'vue';
import { kebab } from '../../../src/shared/values/board.ts';
import type { Values } from '../instance/instance.ts';
import { givenOf, passedOn } from './given.ts';

/** A bridged component, to the Vue component it stands for. */
export const MADE = new WeakMap<object, ComponentOptions>();

/** The type of a node that holds a React element. */
const Held: ComponentOptions = { name: 'Held' };

type Key = PropertyKey | null | undefined;
const keyed = (key: Key): { key?: PropertyKey } =>
  key === null || key === undefined ? {} : { key };

/** The SVG attributes React spells in camel case and SVG with a dash. */
const DASHED =
  /^(?:(?:stroke|fill|font|stop|flood)[A-Z]\w*|clip(?:Path|Rule)|marker(?:Start|Mid|End)|text(?:Anchor|Decoration|Rendering)|dominantBaseline|vectorEffect|paintOrder|shapeRendering)$/;

/** A host element's props of React, as Vue takes them. */
function hostProps(tag: string, props: Values): Values {
  const out: Values = {};
  for (const [name, value] of Object.entries(props)) {
    if (name === 'children') continue;
    const [passed, kept] = passedOn(name, value);
    if (name === 'dangerouslySetInnerHTML') {
      out.innerHTML = (value as { __html: unknown } | undefined)?.__html;
    } else if (name === 'onChange' && (tag === 'input' || tag === 'textarea')) {
      // React calls it at each letter, the browser's `change` comes when the field is left.
      out.onInput = value;
    } else out[DASHED.test(name) ? kebab(name) : passed] = kept;
  }
  return out;
}

/**
 * The slots or the children of the nodes made here, to the props the page wrote: a copy of a node,
 * with other props or a key, keeps them.
 */
const WRITTEN = new WeakMap<object, Values>();

/**
 * What a React page gives the component or the tag of a node, as the page wrote it; none for a node
 * of Vue's own, nor for a tag that holds text alone, which is drawn as written.
 */
export const writtenOf = (vnode: VNode): Values | undefined =>
  WRITTEN.get(vnode.children as object);

/** The Vue node of an element: `node` makes a child of React a child of Vue. */
export function nodeOf(
  type: string | typeof Fragment | ComponentOptions,
  props: Values,
  key: Key,
  node: (child: unknown) => unknown,
): VNode {
  if (typeof type !== 'string' && type !== Fragment) {
    const component = type as ComponentOptions;
    const given = givenOf(component, props, node);
    WRITTEN.set(given.slots, props);
    return createVNode(component, { ...given.props, ...keyed(key) }, given.slots);
  }
  const { children } = props;
  const list = children === undefined ? [] : [children].flat().map((child) => node(child));
  if (typeof type !== 'string') return createVNode(Fragment, keyed(key), list);
  // Text alone stays text, as Vue's own templates give it.
  const isText = typeof children === 'string' || typeof children === 'number';
  WRITTEN.set(list, props);
  return createVNode(
    type,
    { ...hostProps(type, props), ...keyed(key) },
    isText ? String(children) : list,
  );
}

/** Whether a child and all it holds can be nodes of Vue. */
function canBeNode(child: unknown): boolean {
  if (Array.isArray(child)) return child.every(canBeNode);
  if (!isValidElement<Values>(child)) return true;
  const { type, props } = child;
  return typeof type === 'string' || type === ReactFragment
    ? canBeNode(props.children)
    : MADE.has(type);
}

function typeOf(element: ReactElement): string | typeof Fragment | ComponentOptions | undefined {
  const { type } = element;
  if (type === ReactFragment) return Fragment;
  if (typeof type === 'string') return canBeNode(element) ? type : undefined;
  return MADE.get(type);
}

/** A child of React as a child of Vue. */
export function toNode(child: unknown): unknown {
  if (Array.isArray(child)) return child.map((one) => toNode(one));
  if (!isValidElement<Values>(child)) return child;
  const type = typeOf(child);
  return type === undefined
    ? createVNode(Held, { element: child, ...keyed(child.key) })
    : nodeOf(type, child.props, child.key, toNode);
}

/**
 * What a page's function answers where Vue takes a node (a table's cell, a message), an element of
 * React, as a node; any other value as it is.
 */
export const answeredNode = (value: unknown): unknown =>
  isValidElement(value) ? toNode(value) : value;

/** The React element a node holds. */
export function heldElement(vnode: VNode): ReactElement | undefined {
  return vnode.type === Held ? (vnode.props?.element as ReactElement) : undefined;
}
