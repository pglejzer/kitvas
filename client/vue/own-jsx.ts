// The JSX runtime of the page where Vue itself draws the original: an example's JSX makes Vue's own
// nodes, its names read as a page of kitvas reads them.

import { type ComponentOptions, Fragment, type VNode } from 'vue';
import { nodeOf } from './bridge/nodes.ts';
import type { Values } from './instance/instance.ts';

type Key = PropertyKey | null | undefined;

// JSX makes an element's children first, so each is a node already.
const asItIs = (child: unknown): unknown => child;

export function jsxDEV(type: unknown, props: Values, key?: Key): VNode {
  return nodeOf(type as string | ComponentOptions, props, key, asItIs);
}

export function createElement(type: unknown, given: Values | null, ...children: unknown[]): VNode {
  const { key, ...props } = given ?? {};
  if (children.length > 0) props.children = children.length === 1 ? children[0] : children;
  return jsxDEV(type, props, key as Key);
}

export { Fragment, jsxDEV as jsx, jsxDEV as jsxs };
