// What a catalog page reads of React's contexts, for `kit verify` and the trial of `kit compile`
// (`InspectReport.contexts`). The catalog's entry imports this file before the kit, so every
// context the kit creates goes through `createContext` wrapped here and is numbered in creation
// order, the same on every page of one catalog. A read through `useContext` or `use` that returns
// the default with no provider of the context above the component reading it is noted, once, in
// read order (`contexts.missing`), and under each kit component the reader stands in, the nearest and
// every one above it (`contexts.misses`), until `__KITVAS_CONTEXTS_CLEAR__()` empties the noted
// reads: a page kept loaded calls it before each example it draws, while the ids stay.
// `__KITVAS_CONTEXTS__()` walks the drawn tree from `#root` once: it lists each provider under the
// nearest kit component above it, and for each kit component the first element of it in layout, the
// tags of all its elements, and whether that first element is a live region that shows nothing, and
// the `role` of that first element when it has one (`contexts.rendered`, `hosts`, `silent` and
// `roles`).
//
// The page reaches React through the default import: esbuild binds it to React's CommonJS exports
// object, which every importer reads at call time, so a function put on it here is the one the
// kit calls. Nothing changes a value React hands back. A field React does not have (another
// version, a production build) makes the read skip, never throw.

import React from 'react';
import { kitAliases, kitName } from '../../../jsx/kit-name.ts';

export type Call = (...args: unknown[]) => unknown;

/** What the page answers `kit verify`'s inspect. */
export type ContextReads = {
  missing: number[];
  misses: Record<string, number[]>;
  provides: Record<string, number[]>;
  rendered: Record<string, string>;
  hosts: Record<string, string[]>;
  silent: string[];
  roles: Record<string, string>;
};

/** React's exports object: a function put on it is the one the kit calls. */
export const react = React as unknown as Record<string, unknown>;

/** Each context created on the page, to its id and default. */
const contexts = new Map<unknown, { id: number; fallback: unknown }>();
/** Each context's provider (React 19: the context itself), to the context's id. */
const providers = new Map<unknown, number>();
const missing: number[] = [];
/** Each kit name to the ids of `missing` read in it, in read order. */
const missedIn = new Map<string, number[]>();

/** A field of an object; undefined for anything else. */
function at(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[name]
    : undefined;
}

export const callable = (value: unknown): Call | undefined =>
  typeof value === 'function' ? (value as Call) : undefined;

/** The fiber React renders now: its owner in a development build of React 18 or 19. */
export function renderingFiber(): unknown {
  const owner18 = at(
    at(react.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED, 'ReactCurrentOwner'),
    'current',
  );
  if (owner18 !== undefined && owner18 !== null) return owner18;
  const dispatcher = at(react.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, 'A');
  return callable(at(dispatcher, 'getOwner'))?.call(dispatcher);
}

/** Notes a read of a known context that returned its default with no provider above, and in which kit components. */
function noteRead(context: unknown, value: unknown): void {
  const known = contexts.get(context);
  if (known === undefined || !Object.is(value, known.fallback)) return;
  const { id } = known;
  const fiber = renderingFiber();
  if (typeof fiber !== 'object' || fiber === null) return;
  const names: string[] = [];
  for (let up: unknown = fiber; typeof up === 'object' && up !== null; up = at(up, 'return')) {
    if (providers.get(at(up, 'type')) === id) return;
    const name = nameOf(up);
    if (name !== undefined) names.push(name);
  }
  if (!missing.includes(id)) missing.push(id);
  for (const name of names) {
    const ids = missedIn.get(name) ?? [];
    if (!ids.includes(id)) missedIn.set(name, [...ids, id]);
  }
}

/** The kit name of the component a fiber stands for. */
const nameOf = (fiber: unknown): string | undefined =>
  kitName(at(fiber, 'elementType')) ?? kitName(at(fiber, 'type'));

/** The name of the nearest kit component at a fiber or above it; undefined under none. */
export function holderOf(fiber: unknown): string | undefined {
  for (let up = fiber; typeof up === 'object' && up !== null; up = at(up, 'return')) {
    const name = nameOf(up);
    if (name !== undefined) return name;
  }
  return undefined;
}

/** What React keeps on an element under a key of its own that starts with `prefix`. */
export function keptOn(element: Element | null, prefix: string): unknown {
  const key = Object.keys(element ?? {}).find((name) => name.startsWith(prefix));
  return key === undefined ? undefined : at(element, key);
}

/** The boxes of an element, or of a text; none when it is out of layout. */
function rectsOf(node: Element | Text): DOMRectList {
  if (node instanceof Element) return node.getClientRects();
  const range = document.createRange();
  range.selectNodeContents(node);
  return range.getClientRects();
}

const boxed = (node: Element | Text): boolean =>
  [...rectsOf(node)].some((box) => box.width > 0 && box.height > 0);

const LIVE =
  '[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"], [role="log"]';

/** A live region that shows neither a text nor a graphic. */
function isSilent(element: Element): boolean {
  if (!element.matches(LIVE)) return false;
  if ([...element.querySelectorAll('svg, img, canvas, video')].some(boxed)) return false;
  const texts = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (texts.nextNode() !== null) if (boxed(texts.currentNode as Text)) return false;
  return true;
}

/** One walk of the drawn tree in document order: what it says of each kit component mounted in it, with what each missed. */
function readTree(): Omit<ContextReads, 'missing'> {
  const misses = Object.fromEntries(missedIn);
  const provides: Record<string, number[]> = {};
  const rendered: Record<string, string> = {};
  const hosts: Record<string, string[]> = {};
  const roles: Record<string, string> = {};
  /** Each kit name to its first element in layout. */
  const first = new Map<string, Element>();
  const root = keptOn(document.getElementById('root'), '__reactContainer$');
  // The container keeps the first root fiber; the tree drawn now hangs from its root's `current`.
  // `above`: the kit components a fiber stands under, outermost first.
  const stack: { fiber: unknown; above: string[] }[] = [
    { fiber: at(at(root, 'stateNode'), 'current'), above: [] },
  ];
  for (let next = stack.pop(); next !== undefined; next = stack.pop()) {
    const { fiber, above } = next;
    if (typeof fiber !== 'object' || fiber === null) continue;
    const id = providers.get(at(fiber, 'type'));
    const holder = above.at(-1);
    if (id !== undefined && holder !== undefined) {
      const ids = provides[holder] ?? [];
      if (!ids.includes(id)) provides[holder] = [...ids, id].sort((a, b) => a - b);
    }
    const node = at(fiber, 'stateNode');
    if (node instanceof Element) {
      const tag = node.tagName.toLowerCase();
      const laid = rectsOf(node).length > 0;
      for (const name of above) {
        const tags = hosts[name] ?? [];
        if (!tags.includes(tag)) hosts[name] = [...tags, tag].sort();
        if (laid && !first.has(name)) {
          first.set(name, node);
          rendered[name] = tag;
          const role = node.getAttribute('role');
          if (role !== null) roles[name] = role;
        }
      }
    } else if (node instanceof Text && rectsOf(node).length > 0) {
      for (const name of above) if (!first.has(name)) rendered[name] = '#text';
    }
    const name = nameOf(fiber);
    if (name !== undefined) {
      rendered[name] ??= '';
      hosts[name] ??= [];
    }
    stack.push(
      { fiber: at(fiber, 'sibling'), above },
      { fiber: at(fiber, 'child'), above: name === undefined ? above : [...above, name] },
    );
  }
  const silent = [...first].filter(([, element]) => isSilent(element)).map(([name]) => name);
  // One function exported under two names is read under the last; the other names get the same
  // reads, but not `provides` (two holders for one provider would double the trial). Two different
  // functions that draw the same are not covered.
  for (const name of Object.keys(rendered)) {
    for (const alias of kitAliases(name)) {
      rendered[alias] = rendered[name] as string;
      hosts[alias] = hosts[name] as string[];
      if (name in misses) misses[alias] = misses[name] as number[];
      if (name in roles) roles[alias] = roles[name] as string;
      if (silent.includes(name)) silent.push(alias);
    }
  }
  return { misses, provides, rendered, hosts, silent, roles };
}

const create = callable(react.createContext);
const read = callable(react.useContext);
const use = callable(react.use);
if (create !== undefined && read !== undefined) {
  react.createContext = (fallback: unknown, ...rest: unknown[]): unknown => {
    const context = create(fallback, ...rest);
    const id = contexts.size;
    contexts.set(context, { id, fallback });
    const provider = at(context, 'Provider');
    if (provider !== undefined) providers.set(provider, id);
    return context;
  };
  react.useContext = (context: unknown, ...rest: unknown[]): unknown => {
    const value = read(context, ...rest);
    noteRead(context, value);
    return value;
  };
  // `use` takes a promise too, which is no context and is left alone.
  if (use !== undefined) {
    react.use = (usable: unknown): unknown => {
      const value = use(usable);
      noteRead(usable, value);
      return value;
    };
  }
}

(globalThis as { __KITVAS_CONTEXTS__?: () => ContextReads }).__KITVAS_CONTEXTS__ = () => ({
  missing: [...missing],
  ...readTree(),
});
(globalThis as { __KITVAS_CONTEXTS_CLEAR__?: () => void }).__KITVAS_CONTEXTS_CLEAR__ = () => {
  missing.length = 0;
  missedIn.clear();
};
