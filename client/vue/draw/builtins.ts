// Vue's built-in components, drawn with React's own means.
import {
  Activity,
  createContext,
  createElement,
  type ExoticComponent,
  Fragment,
  type ReactNode,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { ErrorCodes, h, ReactiveEffect, type VNode, type VNodeArrayChildren } from 'vue';
import { guarded, type Slots, type Values } from '../instance/instance.ts';
import { reader } from '../instance/reads.ts';
import { queueRedraw } from '../instance/schedule.ts';
import {
  copyOf,
  type Drawing,
  draw,
  drawAll,
  elOf,
  handedOn,
  isComponent,
  rootScopes,
  slotsFor,
} from './draw.ts';

// ---- what leaves the page for a while

/** What a `KeepAlive` holds of one child: whether it is out of the page, and what ends it for good. */
type Keeping = { isHidden(): boolean; ends: Map<unknown, () => void> };
type Entry = { id: string; vnode: VNode; hidden: boolean; keeping: Keeping };

const Kept = createContext<Keeping | null>(null);

/**
 * Runs `end` when a thing leaves the page for good. React runs the same cleanup when a `KeepAlive`
 * hides its child: then `seen` hears of it, and `end` waits until the child is given up.
 */
export function useGone(end: () => void, seen?: (shown: boolean) => void): void {
  const keeping = useContext(Kept);
  const last = useRef({ end, seen });
  last.current = { end, seen };
  useLayoutEffect(() => {
    if (keeping) {
      keeping.ends.delete(last);
      last.current.seen?.(true);
    }
    return () => {
      if (keeping?.isHidden()) {
        last.current.seen?.(false);
        keeping.ends.set(last, () => last.current.end());
      } else {
        last.current.end();
      }
    };
  }, [keeping]);
}

// ---- what leaves with a transition

/** Whether what stands here is on its way out. */
export const Leaving = createContext<() => boolean>(() => false);

/**
 * A child of a transition. Vue has unmounted one that leaves, so what it is made of keeps its last
 * drawing: what it would read may be gone. `stay` is told while the transition around it draws.
 */
export function MayLeave(props: { stay: { isLeaving: boolean }; children?: ReactNode }): ReactNode {
  const { stay, children } = props;
  const outer = useContext(Leaving);
  const isLeaving = useCallback(() => stay.isLeaving || outer(), [stay, outer]);
  return createElement(Leaving.Provider, { value: isLeaving }, children);
}

// ---- slots

/**
 * A view of a built-in component whose slots are run here, tracked: what they read redraws the
 * view, as in Vue, where a built-in is a component with a render of its own.
 */
export function slotted(View: (drawing: Drawing) => ReactNode): (drawing: Drawing) => ReactNode {
  return function Slotted({ vnode, owner, from }) {
    const [, redraw] = useReducer((turn: number) => turn + 1, 0);
    const isLeaving = useContext(Leaving);
    const slots = useRef<Slots>({});
    const drawn = useRef<ReactNode>(null);
    const effect = useRef<ReactiveEffect<Slots> | null>(null);
    if (effect.current === null) {
      effect.current = new ReactiveEffect(() => {
        const held: Slots = {};
        for (const [name, run] of Object.entries(slots.current)) {
          // One that throws draws nothing, as a built-in's own render does in Vue.
          const nodes = guarded(run, owner, ErrorCodes.RENDER_FUNCTION) as VNode[] | undefined;
          held[name] = () => nodes ?? [];
        }
        return held;
      });
      effect.current.scheduler = () => queueRedraw(redraw);
    }
    if (drawn.current === null || !isLeaving()) {
      slots.current = slotsFor(vnode, owner);
      const children = effect.current.run();
      drawn.current = createElement(View, { vnode: copyOf(vnode, { children }), owner, from });
    }
    useGone(() => effect.current?.stop());
    return drawn.current;
  };
}

const slotOf = (vnode: VNode, name: string): VNode[] => (vnode.children as Slots)[name]?.() ?? [];

// ---- KeepAlive

// React's type asks for the children among the props, where `createElement` does not take them.
const Shown = Activity as ExoticComponent<{ mode: 'hidden' | 'visible' }>;

const isNamed = (pattern: unknown, name: string): boolean => {
  if (Array.isArray(pattern)) return pattern.some((one) => isNamed(one, name));
  if (pattern instanceof RegExp) return name.search(pattern) >= 0;
  return String(pattern).split(',').includes(name);
};

function isKept(rules: Values, vnode: VNode): boolean {
  const { name, __name } = vnode.type as { name?: string; __name?: string };
  const called = name ?? __name ?? '';
  if (rules.include && !isNamed(rules.include, called)) return false;
  return !(rules.exclude && isNamed(rules.exclude, called));
}

function endAll(entries: Iterable<Entry>): void {
  for (const { keeping } of entries) for (const end of keeping.ends.values()) end();
}

let made = 0;

function entryOf(vnode: VNode, outer: Keeping | null): Entry {
  const entry: Entry = {
    id: String(made++),
    vnode,
    hidden: false,
    keeping: { isHidden: () => entry.hidden || (outer?.isHidden() ?? false), ends: new Map() },
  };
  return entry;
}

export function KeepAliveView({ vnode, owner, from }: Drawing): ReactNode {
  // A component to Vue: what it holds is its tree.
  const on = rootScopes(vnode, from);
  const outer = useContext(Kept);
  const [cache] = useState(() => new Map<unknown, Entry>());
  const dropped = useRef<Entry[]>([]);
  const nodes = slotOf(vnode, 'default');
  const child = nodes.length === 1 ? nodes.find(isComponent) : undefined;
  const rules = (vnode.props ?? {}) as Values;
  const max = Number(rules.max ?? Number.POSITIVE_INFINITY);

  for (const entry of cache.values()) entry.hidden = true;
  if (child) {
    const key = child.key ?? child.type;
    const entry = cache.get(key) ?? entryOf(child, outer);
    entry.vnode = child;
    entry.hidden = false;
    // Put in last: the first of the cache is the one used longest ago.
    cache.delete(key);
    cache.set(key, entry);
  }
  for (const [key, entry] of cache) {
    if (!entry.hidden || (isKept(rules, entry.vnode) && cache.size <= max)) continue;
    entry.hidden = false;
    cache.delete(key);
    dropped.current.push(entry);
  }
  useLayoutEffect(() => {
    vnode.el = elOf(nodes);
    endAll(dropped.current.splice(0));
  });
  useGone(() => endAll(cache.values()));

  const kept = [...cache.values()].map((entry) =>
    createElement(
      Kept.Provider,
      { key: entry.id, value: entry.keeping },
      createElement(
        Shown,
        { mode: entry.hidden ? 'hidden' : 'visible' },
        draw(entry.vnode, owner, on),
      ),
    ),
  );
  return createElement(Fragment, null, kept, child ? null : draw(nodes, owner));
}

// ---- Suspense

/** Tells the `Suspense` around a component to wait for its `setup`. */
export const Waiting = createContext<((answer: Promise<unknown>) => void) | null>(null);

reader.own?.(Kept, Leaving, Waiting);

export function SuspenseView({ vnode, owner, from }: Drawing): ReactNode {
  const [open, setOpen] = useState(0);
  const wait = useCallback((answer: Promise<unknown>) => {
    const done = () => setOpen((count) => count - 1);
    setOpen((count) => count + 1);
    answer.then(done, done);
  }, []);
  const nodes = slotOf(vnode, 'default');
  useLayoutEffect(() => {
    vnode.el = elOf(nodes);
  });
  return createElement(
    Fragment,
    null,
    // No component to Vue: its content is where the Suspense is, for every scope.
    createElement(
      Waiting.Provider,
      { value: wait },
      createElement(Fragment, null, ...drawAll(nodes, owner, from)),
    ),
    open > 0
      ? createElement(Fragment, null, ...drawAll(slotOf(vnode, 'fallback'), owner, from))
      : null,
  );
}

// ---- Teleport

function targetOf(to: unknown): Element | null {
  if (typeof document === 'undefined') return null;
  return typeof to === 'string' ? document.querySelector(to) : ((to as Element | null) ?? null);
}

export function TeleportView({ vnode, owner, from }: Drawing): ReactNode {
  const [, redraw] = useReducer((turn: number) => turn + 1, 0);
  const { to, disabled } = (vnode.props ?? {}) as Values;
  const inPlace = Boolean(disabled) || disabled === '';
  const target = inPlace ? null : targetOf(to);
  // A target drawn in the same turn is in the page only now.
  useLayoutEffect(() => {
    if (!inPlace && target === null && targetOf(to) !== null) redraw();
  });
  const content = createElement(Fragment, null, ...drawAll(vnode.children, owner, handedOn(from)));
  if (inPlace) return content;
  return target && createPortal(content, target);
}

// ---- Static

function partOf(node: Node): VNode | string | null {
  if (node instanceof Element) {
    const props = Object.fromEntries([...node.attributes].map(({ name, value }) => [name, value]));
    return h(node.localName, props, partsOf(node));
  }
  return node.nodeType === Node.TEXT_NODE ? node.textContent : null;
}

const partsOf = (parent: Node): VNodeArrayChildren => [...parent.childNodes].map(partOf);

/** Markup a template compiler made of parts that never change, read back into elements. */
export function StaticView({ vnode }: Drawing): ReactNode {
  const markup = vnode.children as string;
  const parts = useMemo(() => {
    const box = document.createElement('template');
    box.innerHTML = markup;
    return partsOf(box.content);
  }, [markup]);
  return draw(parts, null);
}
