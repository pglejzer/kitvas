// A model of a component that React gave: the value it sends with `update:<prop>` is kept and given
// back, until its parent gives another. So a field in a prototype takes text with no handler written.
import { type ComponentOptions, camelize, type VNode } from 'vue';
import { isBridged } from '../bridge/nodes.ts';
import type { Values } from '../instance/instance.ts';
import { optionsOf } from '../instance/options.ts';
import { queueRedraw } from '../instance/schedule.ts';
import { copyOf } from './draw.ts';

/** The last value sent for each prop, and what the parent gave when it was sent. */
export type Sent = Record<string, { given: unknown; value: unknown }>;

/** The props a component asks its parent to change. */
function modelsOf(component: ComponentOptions): string[] {
  const { props, emits } = optionsOf(component);
  return [...emits]
    .filter((event) => event.startsWith('update:'))
    .map((event) => camelize(event.slice('update:'.length)))
    .filter((name) => Object.hasOwn(props, name));
}

/** The node with the values its component sent; a node Vue code made is its parent's alone. */
export function modelled(vnode: VNode, sent: Sent, redraw: () => void): VNode {
  if (!isBridged(vnode)) return vnode;
  const props: Values = { ...vnode.props };
  for (const name of modelsOf(vnode.type as ComponentOptions)) {
    const given = props[name];
    const listener = `onUpdate:${name}`;
    // A parent that copies the node may have put a listener of its own beside the first.
    const heard = [props[listener]].flat();
    props[listener] = (value: unknown, ...more: unknown[]): void => {
      sent[name] = { given, value };
      queueRedraw(redraw);
      for (const run of heard) if (typeof run === 'function') run(value, ...more);
    };
    const last = sent[name];
    if (last && Object.is(last.given, given)) props[name] = last.value;
    else delete sent[name];
  }
  return copyOf(vnode, { props });
}
