// The JSX runtime of the page where Vue itself draws the original: an example's JSX makes Vue's own
// nodes, its names read as a page of kitvas reads them.

import { type ComponentOptions, Fragment, type VNode } from 'vue';
import { keepModels } from './bridge/models.ts';
import { nodeOf } from './bridge/nodes.ts';
import type { Values } from './instance/instance.ts';
import { queueRedraw } from './instance/schedule.ts';

type Key = PropertyKey | null | undefined;

// JSX makes an element's children first, so each is a node already.
const asItIs = (child: unknown): unknown => child;

/**
 * Holds the models of a component as a page with `v-model` does: what it sends is given back to it.
 * The value goes to the component itself, as a second run of the example would hand every other
 * component new lists and objects too.
 */
function holdModels(node: VNode): void {
  const props = node.props as Values;
  const sent: Values = {};
  let instance: VNode['component'] = null;
  const give = (): void => {
    // A parent that draws its content again copies the node: the copies share these props.
    Object.assign(props, sent);
    if (instance === null) return;
    Object.assign(instance.vnode.props as Values, sent);
    Object.assign(instance.props, sent);
  };
  const names = keepModels(node.type as ComponentOptions, props, (name, value) => {
    sent[name] = value;
    queueRedraw(give);
  });
  if (names.length === 0) return;
  // The node on the page may be a copy, so the instance is read off the one Vue draws.
  const find = ({ component }: VNode): void => {
    instance = component;
  };
  Object.assign(props, { onVnodeBeforeMount: find, onVnodeBeforeUpdate: find });
}

export function jsxDEV(type: unknown, props: Values, key?: Key): VNode {
  const node = nodeOf(type as string | ComponentOptions, props, key, asItIs);
  if (typeof type !== 'string' && type !== Fragment) holdModels(node);
  return node;
}

export function createElement(type: unknown, given: Values | null, ...children: unknown[]): VNode {
  const { key, ...props } = given ?? {};
  if (children.length > 0) props.children = children.length === 1 ? children[0] : children;
  return jsxDEV(type, props, key as Key);
}

export { Fragment, jsxDEV as jsx, jsxDEV as jsxs };
