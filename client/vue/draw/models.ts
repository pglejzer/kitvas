// A model of a component that React gave: the value it sends with `update:<prop>` is kept and given
// back, until its parent gives another. So a field in a prototype takes text with no handler written.
import type { ComponentOptions, VNode } from 'vue';
import { keepModels } from '../bridge/models.ts';
import { isBridged } from '../bridge/nodes.ts';
import type { Values } from '../instance/instance.ts';
import { queueRedraw } from '../instance/schedule.ts';
import { copyOf } from './draw.ts';

/** The last value sent for each prop, and what the parent gave when it was sent. */
export type Sent = Record<string, { given: unknown; value: unknown }>;

/** The node with the values its component sent; a node Vue code made is its parent's alone. */
export function modelled(vnode: VNode, sent: Sent, redraw: () => void): VNode {
  if (!isBridged(vnode)) return vnode;
  const props: Values = { ...vnode.props };
  const names = keepModels(vnode.type as ComponentOptions, props, (name, value) => {
    sent[name] = { given: vnode.props?.[name], value };
    queueRedraw(redraw);
  });
  for (const name of names) {
    const last = sent[name];
    if (last && Object.is(last.given, props[name])) props[name] = last.value;
    else delete sent[name];
  }
  return copyOf(vnode, { props });
}
