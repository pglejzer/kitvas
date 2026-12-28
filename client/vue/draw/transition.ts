// `Transition` and `TransitionGroup`, drawn by React. React takes an element away at once, so a child
// that goes is kept in the tree until its leaving is done. The hooks are Vue's own
// (`resolveTransitionHooks`); what stands here is `BaseTransition` and `TransitionGroup` of Vue
// (MIT, Copyright (c) 2018-present, Yuxi (Evan) You and Vue contributors; the notice is in
// transition-hooks.ts) on React's terms.
import {
  createElement,
  type ReactElement,
  type ReactNode,
  useLayoutEffect,
  useReducer,
  useRef,
} from 'react';
import {
  BaseTransition,
  type BaseTransitionProps,
  type ComponentInternalInstance,
  type ComponentOptions,
  cloneVNode,
  createVNode,
  getTransitionRawChildren,
  resolveTransitionHooks,
  setTransitionHooks,
  type TransitionHooks,
  type TransitionProps,
  type TransitionState,
  type VNode,
} from 'vue';
import { toNode } from '../bridge/nodes.ts';
import type { Instance, Values } from '../instance/instance.ts';
import { splitProps } from '../instance/props.ts';
import { afterDraw, queueRedraw } from '../instance/schedule.ts';
import { MayLeave, useGone } from './builtins.ts';
import { type Drawing, draw, rootScopes, type Scopes } from './draw.ts';
import { slotsOf } from './slots.ts';
import { keepClasses, playMoves, resolveTransitionProps } from './transition-hooks.ts';

type Mode = BaseTransitionProps['mode'];

/** A child as it is drawn. */
export type Entry = {
  id: number;
  vnode: VNode;
  /** What React draws. A leaving one keeps it, so React does not draw it again. */
  element: ReactElement;
  leaving: boolean;
  /** Tells what is drawn in it that it leaves. */
  stay: { isLeaving: boolean };
  /** Its leaving is done: the next draw is without it. */
  gone: boolean;
  /** Of a leaving one: `out-in` holds the next child back, `in-out` waits until that one entered. */
  mode: Mode;
};

type Life = {
  state: TransitionState;
  entries: Entry[];
  leave(entry: Entry): void;
  remove(entry: Entry): void;
};

let made = 0;

const same = (a: VNode, b: VNode): boolean => a.type === b.type && a.key === b.key;

/** Whether a child leaves with hooks. One that is only shown and hidden goes at once. */
const leaves = ({ vnode }: Entry): boolean => vnode.transition?.persisted === false;

function elementOf(vnode: VNode): HTMLElement | null {
  const el = vnode.el as Node | null;
  return el?.nodeType === 1 ? (el as HTMLElement) : null;
}

/** What a transition's vnode gives: the declared props, and what falls on the element it draws. */
function given(vnode: VNode) {
  const { props, attrs } = splitProps(
    { type: vnode.type as ComponentOptions, defaults: {} } as Instance,
    vnode.props,
  );
  return { props: props as TransitionProps & { tag?: string; moveClass?: string }, attrs };
}

function hooksOf(
  child: VNode,
  props: BaseTransitionProps<Element>,
  life: Life,
  owner: Instance | null,
): TransitionHooks {
  const instance = owner as unknown as ComponentInternalInstance;
  return resolveTransitionHooks(child, props, life.state, instance);
}

/** The children to draw: the new ones, and at their old place those that leave. */
export function place(
  drawn: Entry[],
  children: VNode[],
  owner: Instance | null,
  mode: Mode,
  from?: Scopes,
): { entries: Entry[]; going: Entry[] } {
  const before = drawn.filter((entry) => !entry.gone);
  const rest = before.filter((entry) => !entry.leaving);
  const entries = children.map((vnode): Entry => {
    const was = rest.find((entry) => same(entry.vnode, vnode));
    if (was) rest.splice(rest.indexOf(was), 1);
    else made += 1;
    const id = was?.id ?? made;
    const stay = was?.stay ?? { isLeaving: false };
    const element = createElement(MayLeave, { key: id, stay }, draw(vnode, owner, from));
    return { id, vnode, element, leaving: false, stay, gone: false, mode: undefined };
  });
  const going = rest.filter(leaves).map((entry) => ({ ...entry, leaving: true, mode }));
  // Now, for what is drawn in it may be asked to draw in this same turn.
  for (const { stay } of going) stay.isLeaving = true;
  let at = 0;
  for (const was of before) {
    const now = entries.findIndex((entry) => entry.id === was.id);
    const kept = was.leaving ? was : going.find((entry) => entry.id === was.id);
    if (now >= 0) at = now + 1;
    else if (kept) entries.splice(at++, 0, kept);
  }
  return { entries, going };
}

/** The slot's nodes, lists in it laid out flat. What the slot reads is tracked around the view. */
const childrenOf = (vnode: VNode): VNode[] =>
  getTransitionRawChildren(slotsOf(vnode.children).default?.() ?? []);

function useLife(owner: Instance | null, props: BaseTransitionProps<Element>): Life {
  const [, redraw] = useReducer((count: number) => count + 1, 0);
  const box = useRef<Life>(null);
  box.current ??= {
    state: { isMounted: false, isLeaving: false, isUnmounting: false, leavingVNodes: new Map() },
    entries: [],
    leave() {},
    remove(entry) {
      entry.gone = true;
      // Vue's queue runs before the next paint, so nobody sees the element without its classes.
      queueRedraw(redraw);
    },
  };
  const life = box.current;
  life.leave = (entry) => {
    const el = elementOf(entry.vnode);
    const remove = () => life.remove(entry);
    if (el === null) remove();
    else hooksOf(entry.vnode, props, life, owner).leave(el, remove);
  };
  useGone(() => {
    // From here on Vue's `leave` only cancels an entering that still runs.
    life.state.isUnmounting = true;
    for (const entry of life.entries) if (!entry.leaving && leaves(entry)) life.leave(entry);
  });
  return life;
}

/** Places the children, and once they are in the page starts the leaving of those that go. */
function useEntries(
  life: Life,
  children: VNode[],
  owner: Instance | null,
  mode: Mode,
  from?: Scopes,
) {
  const { entries, going } = place(life.entries, children, owner, mode, from);
  useLayoutEffect(() => {
    // React runs an effect again when it shows a hidden tree.
    if (life.entries === entries) return;
    life.entries = entries;
    // After the hooks of the children: one that is there from the start does not enter.
    afterDraw(() => {
      life.state.isMounted = true;
    });
    for (const { vnode } of entries) {
      const el = elementOf(vnode);
      if (el) keepClasses(el);
    }
    for (const entry of going) if (entry.mode !== 'in-out') life.leave(entry);
    // One that still waits to leave, and whose child came back.
    for (const entry of entries) {
      if (entry.mode === 'in-out' && children.some((child) => same(child, entry.vnode))) {
        life.remove(entry);
      }
    }
  });
  return { entries, going };
}

/** What falls on the one child: attributes, and the directives of the component drawn around it. */
function passOn(child: VNode, attrs: Values, dirs: VNode['dirs']): VNode {
  if (Object.keys(attrs).length === 0 && !dirs) return child;
  const root = cloneVNode(child, attrs);
  if (dirs) root.dirs = [...(root.dirs ?? []), ...dirs];
  return root;
}

/** `Transition` and `BaseTransition`: one child, that enters and leaves. */
export function TransitionView({ vnode, owner, from }: Drawing): ReactNode {
  const { props: raw, attrs } = given(vnode);
  const props = (vnode.type as unknown) === BaseTransition ? raw : resolveTransitionProps(raw);
  const life = useLife(owner, props);
  const found = childrenOf(vnode)[0];
  const child = found && passOn(found, attrs, vnode.dirs);
  const hooks = child && hooksOf(child, props, life, owner);
  if (child && hooks) {
    setTransitionHooks(child, hooks);
    // The root of a component that stands in a transition itself takes the hooks of that one.
    if (vnode.transition) setTransitionHooks(child, vnode.transition);
  }

  const mode = child && props.mode;
  const shown = life.entries.find((entry) => !entry.leaving);
  const swaps = child && shown && leaves(shown) && !same(shown.vnode, child);
  const waits =
    life.entries.some((entry) => entry.mode === 'out-in' && !entry.gone) ||
    (mode === 'out-in' && swaps);
  // A component to Vue: the child is its tree.
  const { entries, going } = useEntries(
    life,
    child && !waits ? [child] : [],
    owner,
    mode,
    rootScopes(vnode, from),
  );
  if (hooks && mode === 'in-out') {
    // Vue calls it when the new child has entered.
    hooks.delayedLeave = () => {
      for (const entry of going) {
        if (entry.mode !== 'in-out' || entry.gone) continue;
        entry.mode = undefined;
        life.leave(entry);
      }
    };
  }
  useLayoutEffect(() => {
    vnode.el = entries.at(-1)?.vnode.el ?? null;
  });
  return entries.map((entry) => entry.element);
}

/** Where the children stand. A hidden one has no place to move from. */
function placesOf(entries: Entry[]): Map<HTMLElement, DOMRect> {
  const places = new Map<HTMLElement, DOMRect>();
  for (const { vnode, leaving } of entries) {
    const el = elementOf(vnode);
    if (el && !leaving && el.style.display !== 'none') places.set(el, el.getBoundingClientRect());
  }
  return places;
}

/** `TransitionGroup`: keyed children, that enter, leave and move to their new places. */
export function GroupView({ vnode, owner, from }: Drawing): ReactNode {
  const { props: raw, attrs } = given(vnode);
  const props = resolveTransitionProps(raw);
  const life = useLife(owner, props);
  // React has not changed the page yet.
  const before = placesOf(life.entries);
  const children = childrenOf(vnode);
  for (const child of children) {
    if (child.key !== null) setTransitionHooks(child, hooksOf(child, props, life, owner));
  }
  const { entries } = useEntries(life, children, owner, undefined);
  const elements = entries.map((entry) => entry.element);
  const root = raw.tag ? createVNode(raw.tag, attrs, elements.map(toNode) as VNode[]) : null;
  if (root) root.dirs = vnode.dirs;
  useLayoutEffect(() => {
    vnode.el = root ? root.el : (entries[0]?.vnode.el ?? null);
    playMoves(before, raw.moveClass || `${raw.name || 'v'}-move`);
  });
  // The element of its tag is its tree; without one the tree is a list, which takes no scope.
  return root ? draw(root, owner, rootScopes(vnode, from)) : elements;
}
