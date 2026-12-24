// A host element of Vue's tree: React draws it with its attributes; its listeners, live fields, ref,
// directives and transition are set on it once it is in the page, in the order Vue has.
import {
  type ClassAttributes,
  createElement,
  type DOMAttributes,
  type ReactNode,
  useId,
  useLayoutEffect,
  useRef,
} from 'react';
import { type DirectiveHook, isRef, type ObjectDirective, type VNode } from 'vue';
import type { Instance, Values } from '../instance/instance.ts';
import { attributesOf } from './attributes.ts';
import { useGone } from './builtins.ts';
import { type Drawing, drawAll } from './draw.ts';
import { patchListeners } from './events.ts';
import { patchFields } from './fields.ts';
import { keepClasses } from './transition-hooks.ts';

type VNodeRef = VNode['ref'];
/** A ref as `createVNode` keeps it: `k` its name in the refs, `f` one of a list. */
type RefAtom = { r: unknown; k?: string; f?: boolean };

const atomsOf = (ref: VNodeRef | undefined): RefAtom[] =>
  ref ? ([ref].flat() as unknown as RefAtom[]) : [];

function putRef({ r, k, f }: RefAtom, value: unknown, owner: Instance | null, on: boolean): void {
  const refs = owner?.refs ?? {};
  const next = (held: unknown): unknown => {
    // An element that leaves may share its ref with the one that took its place.
    if (!f) return on ? value : held === value ? null : held;
    if (!Array.isArray(held)) return on ? [value] : held;
    const at = held.indexOf(value);
    if (on && at < 0) held.push(value);
    if (!on && at >= 0) held.splice(at, 1);
    return held;
  };
  if (typeof r === 'function') {
    r(on ? value : null, refs);
  } else if (isRef(r)) {
    r.value = next(r.value);
    if (k) refs[k] = r.value;
  } else if (typeof r === 'string') {
    refs[r] = next(refs[r]);
    const state = owner?.setupState ?? {};
    if (Object.hasOwn(state, r) && state[r] !== refs[r]) state[r] = refs[r];
  }
}

/** Fills the refs of a vnode, and empties those the one before had and this one has not. */
export function setRef(
  now: VNodeRef,
  before: VNodeRef | undefined,
  value: unknown,
  owner: Instance | null,
): void {
  const atoms = atomsOf(now);
  for (const [i, old] of atomsOf(before).entries()) {
    const next = atoms[i];
    // Vue calls a function that is replaced by another only with the new one.
    if (!next || (next.r !== old.r && typeof old.r !== 'function')) {
      putRef(old, value, owner, false);
    }
  }
  for (const atom of atoms) putRef(atom, value, owner, true);
}

/** Calls a vnode's own hook, such as `onVnodeMounted`. */
export function tell(name: string, vnode: VNode, before?: VNode): void {
  for (const run of [vnode.props?.[name]].flat()) {
    if (typeof run === 'function') run(vnode, before);
  }
}

/** Calls the directives of a vnode. */
function direct(
  name: Exclude<keyof ObjectDirective, 'getSSRProps' | 'deep'>,
  vnode: VNode,
  before: VNode | null = null,
): void {
  for (const [i, binding] of (vnode.dirs ?? []).entries()) {
    if (before?.dirs) binding.oldValue = before.dirs[i]?.value;
    const hook = binding.dir[name] as DirectiveHook | undefined;
    hook?.(vnode.el, binding, vnode, before);
  }
}

/** The hooks of a transition that puts its element in; one that only shows and hides it does not. */
const entering = ({ transition }: VNode) => (transition?.persisted === false ? transition : null);

/** What Vue does before an element is in the page. */
function beforeMount(el: Element, vnode: VNode): void {
  vnode.el = el;
  direct('created', vnode);
  patchListeners(el, vnode.props, null);
  patchFields(el, vnode.props, null);
  tell('onVnodeBeforeMount', vnode);
  direct('beforeMount', vnode);
  entering(vnode)?.beforeEnter(el);
}

function mounted(el: Element, vnode: VNode, owner: Instance | null): void {
  setRef(vnode.ref, null, el, owner);
  tell('onVnodeMounted', vnode);
  entering(vnode)?.enter(el);
  direct('mounted', vnode);
}

function updated(el: Element, vnode: VNode, before: VNode, owner: Instance | null): void {
  if (vnode.transition) keepClasses(el);
  tell('onVnodeBeforeUpdate', vnode, before);
  direct('beforeUpdate', vnode, before);
  patchListeners(el, vnode.props, before.props);
  patchFields(el, vnode.props, before.props);
  setRef(vnode.ref, before.ref, el, owner);
  tell('onVnodeUpdated', vnode, before);
  direct('updated', vnode, before);
}

/** Marks an element that a transition puts in, for its first commit. */
const MARK = 'data-entering';

/**
 * The first child of an element that enters. React runs the effects of the children first and gives
 * the element only then, but a `mounted` hook among them must see the classes it enters with: so
 * this child, before all others, finds the element by its mark.
 */
function First({ id, begin }: { id: string; begin: (el: Element) => void }): ReactNode {
  useLayoutEffect(() => {
    const el = document.querySelector(`[${MARK}="${id}"]`);
    if (el) begin(el);
  });
  return null;
}

export function Host({ vnode, owner }: Drawing): ReactNode {
  const id = useId();
  const box = useRef<Element>(null);
  const last = useRef<VNode>(null);
  const hasBegun = useRef(false);
  const begin = (el: Element): void => {
    if (hasBegun.current) return;
    hasBegun.current = true;
    el.removeAttribute(MARK);
    beforeMount(el, vnode);
  };
  useLayoutEffect(() => {
    const el = box.current;
    const before = last.current;
    if (el === null || before === vnode) return;
    vnode.el = el;
    last.current = vnode;
    if (before === null) {
      begin(el);
      mounted(el, vnode, owner);
    } else updated(el, vnode, before, owner);
  });
  useGone(() => {
    const gone = last.current;
    if (gone === null) return;
    setRef(null, gone.ref, gone.el, owner);
    tell('onVnodeBeforeUnmount', gone);
    direct('beforeUnmount', gone);
    tell('onVnodeUnmounted', gone);
    direct('unmounted', gone);
  });
  const attributes = attributesOf(vnode.type as string, vnode.props as Values | null);
  const tag = vnode.type as string;
  const props = { ...attributes, ref: box } as DOMAttributes<Element> & ClassAttributes<Element>;
  // Markup or text among the props wins over the children.
  if (attributes.dangerouslySetInnerHTML || 'children' in attributes) {
    return createElement(tag, props);
  }
  const children = drawAll(vnode.children, owner);
  if (!Array.isArray(vnode.children)) return createElement(tag, props, ...children);
  const isFirst = typeof document !== 'undefined' && !hasBegun.current && vnode.transition !== null;
  // The place of the first child is always there, so the others keep theirs when it goes.
  return createElement(
    tag,
    isFirst ? ({ ...props, [MARK]: id } as typeof props) : props,
    isFirst ? createElement(First, { id, begin }) : null,
    ...children,
  );
}
