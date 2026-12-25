// A host element of Vue's tree: React draws it with its attributes; its listeners, live fields, ref,
// directives and transition are set on it once it is in the page, in the order Vue has.
import {
  type ClassAttributes,
  createElement,
  type DOMAttributes,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  Comment,
  type DirectiveHook,
  Fragment,
  isRef,
  isVNode,
  type ObjectDirective,
  Text,
  type VNode,
} from 'vue';
import type { Instance, Values } from '../instance/instance.ts';
import { afterDraw } from '../instance/schedule.ts';
import { attributesOf, isDrawing } from './attributes.ts';
import { useGone } from './builtins.ts';
import { type Drawing, drawAll, handedOn, scopesOn } from './draw.ts';
import { patchListeners } from './events.ts';
import { patchFields } from './fields.ts';
import { keepClasses } from './transition-hooks.ts';

// Vue draws any tag. React asks the browser and says of one it does not know, once it is made, that a
// component may be meant.
if (typeof HTMLUnknownElement === 'function') {
  Object.defineProperty(HTMLUnknownElement.prototype, Symbol.toStringTag, { value: 'HTMLElement' });
}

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
  afterDraw(() => {
    tell('onVnodeMounted', vnode);
    entering(vnode)?.enter(el);
    direct('mounted', vnode);
    // As the browser does for an element that comes with `autofocus` while nothing has focus.
    if (el instanceof HTMLElement && el.autofocus && document.activeElement === document.body)
      el.focus();
  });
}

function updated(el: Element, vnode: VNode, before: VNode, owner: Instance | null): void {
  if (vnode.transition) keepClasses(el);
  tell('onVnodeBeforeUpdate', vnode, before);
  direct('beforeUpdate', vnode, before);
  patchListeners(el, vnode.props, before.props);
  patchFields(el, vnode.props, before.props);
  setRef(vnode.ref, before.ref, el, owner);
  afterDraw(() => {
    tell('onVnodeUpdated', vnode, before);
    direct('updated', vnode, before);
  });
}

/** The text a tree of texts and lists shows; undefined where more than text stands in it. */
function textOf(node: unknown): string | undefined {
  if (Array.isArray(node)) {
    const texts = node.map(textOf);
    return texts.includes(undefined) ? undefined : texts.join('');
  }
  if (!isVNode(node)) return node === null || typeof node === 'boolean' ? '' : String(node ?? '');
  if (node.type === Comment) return '';
  return node.type === Fragment || node.type === Text ? textOf(node.children) : undefined;
}

/** Vue's flag of an element whose children are text. */
const HOLDS_TEXT = 8;

export function Host({ vnode, owner, from }: Drawing): ReactNode {
  const box = useRef<Element>(null);
  const last = useRef<VNode>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const before = last.current;
    if (el === null || before === vnode) return;
    vnode.el = el;
    last.current = vnode;
    if (before === null) {
      beforeMount(el, vnode);
      mounted(el, vnode, owner);
    } else updated(el, vnode, before, owner);
  });
  useGone(() => {
    const gone = last.current;
    if (gone === null) return;
    setRef(null, gone.ref, gone.el, owner);
    tell('onVnodeBeforeUnmount', gone);
    direct('beforeUnmount', gone);
    afterDraw(() => {
      tell('onVnodeUnmounted', gone);
      direct('unmounted', gone);
    });
  });
  // As the browser makes it: React takes a tag of HTML in lower case only.
  const written = vnode.type as string;
  const tag = isDrawing(written) ? written : written.toLowerCase();
  const attributes = attributesOf(tag, vnode.props as Values | null);
  for (const scope of scopesOn(vnode, from) ?? []) attributes[scope] = '';
  // `patchFields` writes the later ones.
  const [firstStyle] = useState(attributes.style);
  // Vue says nothing of children in an element a person edits, where React warns.
  const props = {
    ...attributes,
    style: firstStyle,
    suppressContentEditableWarning: true,
    ref: box,
  } as DOMAttributes<Element> & ClassAttributes<Element>;
  // Markup or text among the props wins over the children.
  if (attributes.dangerouslySetInnerHTML || 'children' in attributes) {
    return createElement(tag, props);
  }
  // Vue writes the children of what once held text as text, whatever a clone was given since.
  const isText = (vnode.shapeFlag & HOLDS_TEXT) !== 0;
  // React reads an option's value from its text, and takes no list there.
  const text = isText
    ? String(vnode.children)
    : tag === 'option'
      ? textOf(vnode.children)
      : undefined;
  if (text !== undefined) return createElement(tag, props, text);
  // Slots an element was given stay slots when none is the default one: Vue draws nothing of them.
  const nodes = Array.isArray(vnode.children) ? vnode.children : [];
  return createElement(tag, props, ...drawAll(nodes, owner, handedOn(from)));
}
