// A vnode's children as slot functions, each answering with vnodes.
// The rules follow `normalizeSlot` and `normalizeVNode` of Vue's runtime-core (MIT, (c) Yuxi (Evan) You).
import { Comment, createVNode, Fragment, isVNode, Text, type VNode } from 'vue';
import { answeredNode } from '../bridge/nodes.ts';
import type { Slots } from '../instance/instance.ts';

function nodeOf(given: unknown): VNode {
  const value = answeredNode(given);
  if (isVNode(value)) return value;
  if (value === null || value === undefined || typeof value === 'boolean') {
    return createVNode(Comment);
  }
  if (Array.isArray(value)) return createVNode(Fragment, null, value.slice());
  return createVNode(Text, null, String(value));
}

const nodesOf = (value: unknown): VNode[] =>
  Array.isArray(value) ? value.map(nodeOf) : [nodeOf(value)];

export function slotsOf(children: unknown): Slots {
  if (children === null || children === undefined) return {};
  const given =
    typeof children === 'object' && !Array.isArray(children) && !isVNode(children)
      ? children
      : { default: children };
  const slots: Slots = {};
  for (const [name, value] of Object.entries(given)) {
    if (name.startsWith('_') || name === '$stable') continue;
    if (value === null || value === undefined) continue;
    if (typeof value === 'function') {
      slots[name] = (scope) => nodesOf(value(scope));
    } else {
      const nodes = nodesOf(value);
      slots[name] = () => nodes;
    }
  }
  return slots;
}
