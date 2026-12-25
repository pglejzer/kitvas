// A tree of Vue nodes as React elements. Vue's block tree and patch flags are for its own renderer.
import {
  cloneElement,
  createContext,
  createElement,
  Fragment,
  isValidElement,
  type ReactNode,
  type RefObject,
  useContext,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  BaseTransition,
  Comment,
  type ComponentOptions,
  isVNode,
  KeepAlive,
  Static,
  Suspense,
  Teleport,
  Text,
  Transition,
  TransitionGroup,
  toRaw,
  type VNode,
  Fragment as VueFragment,
} from 'vue';
import { heldElement, toNode, writtenOf } from '../bridge/nodes.ts';
import {
  answered,
  call,
  given,
  type Instance,
  publicOf,
  ROOT_IN_LIST,
  runIn,
  type Slots,
  start,
  stop,
  treeOf,
  type Values,
} from '../instance/instance.ts';
import { afterDraw } from '../instance/schedule.ts';
import {
  KeepAliveView,
  Leaving,
  StaticView,
  SuspenseView,
  slotted,
  TeleportView,
  useGone,
  Waiting,
} from './builtins.ts';
import { Host, setRef, tell } from './element.ts';
import { modelled, type Sent } from './models.ts';
import { slotsOf } from './slots.ts';
import { GroupView, TransitionView } from './transition.ts';

/**
 * The scopes of `<style scoped>` that come from above a node, as Vue's renderer hands them down:
 * `slots` go on through lists and elements, `root` stops at the element a component's tree is.
 */
export type Scopes = { slots?: string[]; root?: string[] };

/** What Vue's node makers write on a node and its public type does not show. */
type Scoped = { scopeId?: string | null; slotScopeIds?: string[] | null };

/** The attributes an element of this node takes: its own scope and all that came to it. */
export function scopesOn(vnode: VNode, from?: Scopes): string[] | undefined {
  const { scopeId } = vnode as unknown as Scoped;
  if (!scopeId && !from) return undefined;
  return [...(scopeId ? [scopeId] : []), ...(from?.slots ?? []), ...(from?.root ?? [])];
}

/** What the tree of a component's node is given. */
export function rootScopes(vnode: VNode, from?: Scopes): Scopes | undefined {
  const root = scopesOn(vnode, from);
  return root && { root };
}

/** What goes on down to the children of an element. */
export const handedOn = (from?: Scopes): Scopes | undefined => from?.slots && { slots: from.slots };

/**
 * What every view is given: the node, the instance whose render made it, and its scopes; for a
 * component a React page wrote, the props as written, which kitvas reads off the drawn page.
 */
export type Drawing = {
  vnode: VNode;
  owner: Instance | null;
  from?: Scopes | undefined;
  'data-ks-written'?: Values;
};
type View = (drawing: Drawing) => ReactNode;

/** The instance the components below stand in on the page. */
export const Parent = createContext<Instance | null>(null);

const BUILT_IN = new Map<unknown, View>([
  [Static, StaticView],
  [Teleport, TeleportView],
  [Transition, slotted(TransitionView)],
  [BaseTransition, slotted(TransitionView)],
  [TransitionGroup, slotted(GroupView)],
  [KeepAlive, slotted(KeepAliveView)],
  [Suspense, slotted(SuspenseView)],
]);
const views = new Map<unknown, View>(BUILT_IN);

/** A React type for each Vue type, so that React starts anew where one takes another's place. */
function viewOf(type: unknown): View {
  let view = views.get(type);
  if (!view) {
    const Drawer = typeof type === 'string' ? Host : Drawn;
    view = (drawing) => Drawer(drawing);
    views.set(type, view);
  }
  return view;
}

export const isComponent = (node: unknown): node is VNode =>
  isVNode(node) && (typeof node.type === 'object' || typeof node.type === 'function');

/** The slots given to a component: they run in the instance they are written in. */
export function slotsFor(vnode: VNode, owner: Instance | null): Slots {
  const slots: Slots = {};
  for (const [name, run] of Object.entries(slotsOf(vnode.children))) {
    slots[name] = (scope) => runIn(owner, 'render', () => run(scope));
  }
  return slots;
}

/** A key that siblings share, which Vue draws and React drops, stays the first one's alone. */
export function drawAll(children: unknown, owner: Instance | null, from?: Scopes): ReactNode[] {
  const met = new Map<string, number>();
  return (Array.isArray(children) ? children : [children]).map((child) => {
    const drawn = draw(child, owner, from);
    if (!isValidElement(drawn) || drawn.key === null) return drawn;
    const before = met.get(drawn.key) ?? 0;
    met.set(drawn.key, before + 1);
    return before === 0 ? drawn : cloneElement(drawn, { key: `${drawn.key}:${before}` });
  });
}

export function draw(node: unknown, owner: Instance | null, from?: Scopes): ReactNode {
  if (Array.isArray(node)) {
    return createElement(Fragment, null, ...drawAll(node, owner, handedOn(from)));
  }
  if (node === null || node === undefined || typeof node === 'boolean') return null;
  if (isValidElement(node)) return draw(toNode(node), owner, from);
  if (!isVNode(node)) return String(node);
  const held = heldElement(node);
  if (held) return held;
  if (node.type === Comment) return null;
  if (node.type === Text) return node.children as string;
  // `ctx` is the instance whose render made the node: for one of a slot, not the one it is drawn in.
  const own = (node as unknown as { ctx: Instance | null }).ctx ?? owner;
  const key = node.key === null ? {} : { key: String(node.key) };
  if (node.type === VueFragment) {
    const { slotScopeIds } = node as unknown as Scoped;
    const on = slotScopeIds ? { ...from, slots: [...(from?.slots ?? []), ...slotScopeIds] } : from;
    // A list that holds one root and comments is that root to the component.
    const isOneRoot = node.patchFlag > 0 && node.patchFlag & ROOT_IN_LIST;
    return createElement(
      Fragment,
      key,
      ...drawAll(node.children, own, isOneRoot ? on : handedOn(on)),
    );
  }
  const written = writtenOf(node);
  return createElement(viewOf(node.type), {
    ...key,
    vnode: node,
    owner: own,
    from,
    ...(written && { 'data-ks-written': written }),
  });
}

/** A copy of a node with other parts. What is found for the copy, its element and its instance, is the node's own. */
export function copyOf(vnode: VNode, parts: { props?: Values; children?: Slots }): VNode {
  const copy = { ...vnode, ...parts } as unknown as VNode;
  for (const name of ['el', 'component'] as const) {
    Object.defineProperty(copy, name, {
      enumerable: true,
      get: () => vnode[name],
      set: (found: unknown) => {
        Object.assign(vnode, { [name]: found });
      },
    });
  }
  return copy;
}

/** The first element a tree drew. */
export function elOf(node: unknown): VNode['el'] {
  if (Array.isArray(node)) {
    for (const child of node) {
      const el = elOf(child);
      if (el) return el;
    }
    return null;
  }
  if (!isVNode(node)) return null;
  return node.type === VueFragment ? elOf(node.children) : node.el;
}

/** The last thing a tree drew. */
function lastOf(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(lastOf).findLast((found) => found);
  if (!isVNode(node)) return null;
  if (node.type === VueFragment) return node.anchor ?? lastOf(node.children);
  return lastOf(node.component?.subTree) ?? node.el;
}

/**
 * Puts the empty text that ends the list a component drew behind it, as Vue has one there: a package
 * asks with it whether an element stands in the list.
 */
function endList(list: VNode, end: Text): void {
  const last = (lastOf(list.children) ?? list.el) as ChildNode;
  if (last.nextSibling !== end) last.after(end);
  list.anchor = end as unknown as VNode['anchor'];
}

/** Whether a tree surely draws an element of its own. */
function hasElement(node: unknown): boolean {
  if (Array.isArray(node)) return node.some(hasElement);
  if (!isVNode(node)) return false;
  if (node.type === VueFragment) return hasElement(node.children);
  if (BUILT_IN.has(node.type) || heldElement(node)) return false;
  return typeof node.type === 'string' || isComponent(node);
}

/**
 * An empty text in the page before what a component drew, where that is a list or no element, as Vue
 * has one there: a component finds its neighbours and its parent through `$el`. React gives no hold
 * of a text of its own, so an element marks the place until the text is put in, before the page is
 * painted.
 */
function Anchor({ at }: { at: RefObject<Node | null> }): ReactNode {
  const [isMarked, setMarked] = useState(typeof document !== 'undefined');
  const mark = useRef<Element>(null);
  useLayoutEffect(() => {
    if (at.current !== null || mark.current === null) return;
    at.current = document.createTextNode('');
    mark.current.before(at.current);
    setMarked(false);
  }, [at]);
  useGone(() => {
    at.current?.parentNode?.removeChild(at.current);
    at.current = null;
  });
  return isMarked ? createElement('template', { ref: mark }) : null;
}

/** Whether a component's element is the empty text before what it drew. */
const isAnchored = (tree: VNode | null): boolean => tree?.type === VueFragment || !hasElement(tree);

/** Whether a parent's new vnode asks for a new draw: Vue's `shouldUpdateComponent`. */
function isChanged(before: VNode, now: VNode): boolean {
  if (before === now) return false;
  if (before.children || now.children || now.dirs || now.transition) return true;
  const old: Values = before.props ?? {};
  const props: Values = now.props ?? {};
  const names = Object.keys(props);
  return (
    names.length !== Object.keys(old).length || names.some((name) => props[name] !== old[name])
  );
}

/** The answer of an async `setup` that has not come yet. */
function pendingOf(inst: Instance): Promise<unknown> | null {
  const answer: unknown = toRaw(inst.setupState);
  return answer instanceof Promise ? answer : null;
}

/** Whether a component is all that another one drew. */
const isTreeOf = (inst: Instance, parent: Instance): boolean =>
  (parent.subTree?.component as unknown) === inst;

/** One draw of a component. */
type Life = { inst: Instance; vnode: VNode; turn: number; tree: VNode | null; isNew: boolean };

function lifeOf(inst: Instance, vnode: VNode, turn: number, before?: VNode): Life {
  if (pendingOf(inst)) return { inst, vnode, turn, tree: null, isNew: true };
  tell(inst.isMounted ? 'onVnodeBeforeUpdate' : 'onVnodeBeforeMount', vnode, before);
  call(inst, inst.isMounted ? 'bu' : 'bm');
  return { inst, vnode, turn, tree: treeOf(inst), isNew: true };
}

export function Drawn({ vnode, owner, from }: Drawing): ReactNode {
  const parent = useContext(Parent);
  const wait = useContext(Waiting);
  const isLeaving = useContext(Leaving);
  const [turn, redraw] = useReducer((count: number) => count + 1, 0);
  const box = useRef<Life>(null);
  const last = useRef<VNode>(null);
  const anchor = useRef<Node>(null);
  const end = useRef<Text>(null);
  const drawn = useRef<ReactNode>(null);
  const sent = useRef<Sent>({});

  let life = box.current;
  if (life === null) {
    const slots = slotsFor(vnode, owner);
    const shown = modelled(vnode, sent.current, redraw);
    const inst = start(vnode.type as ComponentOptions, shown, slots, parent, redraw);
    life = lifeOf(inst, vnode, turn);
  } else if (!isLeaving() && (turn !== life.turn || isChanged(life.vnode, vnode))) {
    const shown = modelled(vnode, sent.current, redraw);
    if (shown !== life.vnode) given(life.inst, shown, slotsFor(vnode, owner));
    life = lifeOf(life.inst, vnode, turn, life.vnode);
  }
  box.current = life;
  const { inst, tree } = life;

  useLayoutEffect(() => {
    const answer = pendingOf(inst);
    if (answer === null) return;
    wait?.(answer);
    const come = (got: unknown): void => {
      answered(inst, got);
      if (!inst.isUnmounted) inst.update();
    };
    answer.then(come, () => come(null));
  }, [inst, wait]);
  useLayoutEffect(() => {
    const before = last.current;
    const el = (tree?.type === VueFragment ? null : elOf(tree)) ?? anchor.current;
    if (tree) tree.el = el;
    if (tree?.type === VueFragment) {
      end.current ??= document.createTextNode('');
      endList(tree, end.current);
    }
    vnode.el = el;
    vnode.component = inst as unknown as VNode['component'];
    const current = box.current;
    // One that asked for no new draw: a draw has given the instance its node.
    if (vnode !== current?.vnode) inst.vnode = vnode;
    last.current = vnode;
    // A component whose whole tree is this one has the same element.
    for (let at = inst; at.parent && isTreeOf(at, at.parent); at = at.parent) {
      at.parent.vnode.el = el;
    }
    setRef(vnode.ref, before?.ref, publicOf(inst), owner);
    if (!current?.isNew || pendingOf(inst)) return;
    current.isNew = false;
    const isUpdate = inst.isMounted;
    inst.isMounted = true;
    afterDraw(() => {
      call(inst, isUpdate ? 'u' : 'm');
      tell(isUpdate ? 'onVnodeUpdated' : 'onVnodeMounted', vnode, before ?? undefined);
    });
  });
  useGone(
    () => {
      const gone = last.current ?? vnode;
      end.current?.remove();
      setRef(null, gone.ref, publicOf(inst), owner);
      tell('onVnodeBeforeUnmount', gone);
      call(inst, 'bum');
      stop(inst);
      afterDraw(() => {
        call(inst, 'um');
        // Not before: a hook may still send an event.
        inst.isUnmounted = true;
        tell('onVnodeUnmounted', gone);
      });
    },
    (shown) => {
      inst.isDeactivated = !shown;
      call(inst, shown ? 'a' : 'da');
    },
  );

  // The same elements as last time let React leave the tree below alone.
  if (life.isNew) {
    drawn.current = createElement(
      Parent.Provider,
      { value: inst },
      isAnchored(tree) ? createElement(Anchor, { at: anchor }) : null,
      draw(tree, inst, rootScopes(vnode, from)),
    );
  }
  return drawn.current;
}
