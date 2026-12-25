// What a catalog page reads of React's contexts, for `kit verify` and the trial of `kit compile`
// (`InspectReport.contexts`). The catalog's entry imports this file before the kit, so every
// context the kit creates goes through `createContext` wrapped here and is numbered in creation
// order, the same on every page of one catalog. A read through `useContext` or `use` that returns
// the default with no provider of the context above the component reading it is noted, once, in
// read order (`contexts.missing`), and under each kit component the reader stands in, the nearest and
// every one above it (`contexts.misses`), until `__KITVAS_CONTEXTS_CLEAR__()` empties the noted
// reads: a page kept loaded calls it before each example it draws, while the ids stay.
// `__KITVAS_CONTEXTS__()` walks the drawn tree from `#root` once: it lists each provider under the
// nearest kit component above it (`contexts.provides`) and, when that one is drawn by another, under
// the nearest the example writes (`contexts.through`), and for each kit component the first element of it in layout, the
// tags of all its elements, whether what it has in layout shows nothing, and whether that first
// element is a live region then, and the `role` of that first element when it has one
// (`contexts.rendered`, `hosts`, `blank`, `silent` and `roles`).
//
// Vue's `provide` and `inject` are noted in the same lists, as the runtime that draws a Vue package
// on React tells of them (`client/vue/instance/reads.ts`); the contexts that runtime makes for itself
// are left out.
//
// The page reaches React through the default import: esbuild binds it to React's CommonJS exports
// object, which every importer reads at call time, so a function put on it here is the one the
// kit calls. Nothing changes a value React hands back. A field React does not have (another
// version, a production build) makes the read skip, never throw.

import React from 'react';
import { shortHash } from '../../../../src/shared/values/numbers.ts';
import { kitAliases, kitName } from '../../../jsx/kit-name.ts';
import { type Reader, reader } from '../../../vue/instance/reads.ts';

export type Call = (...args: unknown[]) => unknown;

/** What the page answers `kit verify`'s inspect. */
export type ContextReads = {
  missing: number[];
  misses: Record<string, number[]>;
  provides: Record<string, number[]>;
  through: Record<string, number[]>;
  rendered: Record<string, string>;
  hosts: Record<string, string[]>;
  silent: string[];
  blank: string[];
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
/** Each kit name to the ids of the Vue keys provided in it. */
const providedIn = new Map<string, number[]>();
/** Each kit name an example writes to the ids of the keys a kit component it draws provides. */
const providedThrough = new Map<string, number[]>();
/** Each Vue component the kit runs on React, to the React component made of it. */
const bridged = new Map<unknown, unknown>();
let created = 0;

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

/** Adds an id to those of a kit name, once. */
function add(to: Map<string, number[]>, name: string, id: number): void {
  const ids = to.get(name) ?? [];
  if (!ids.includes(id)) to.set(name, [...ids, id]);
}

/** Notes a read of a known context that returned its default. */
function noteRead(context: unknown, value: unknown): void {
  const known = contexts.get(context);
  if (known !== undefined && Object.is(value, known.fallback)) noteMissed(known.id);
}

/** Notes what the component drawn now read with no provider above, and in which kit components. */
function noteMissed(id: number): void {
  const fiber = renderingFiber();
  if (typeof fiber !== 'object' || fiber === null) return;
  const names: string[] = [];
  for (let up: unknown = fiber; typeof up === 'object' && up !== null; up = at(up, 'return')) {
    if (providers.get(at(up, 'type')) === id) return;
    const name = nameOf(up);
    if (name !== undefined) names.push(name);
  }
  if (!missing.includes(id)) missing.push(id);
  for (const name of names) add(missedIn, name, id);
}

/**
 * The id of a key of Vue's `provide`, made from its text, so it is the same on every page; past every
 * id of a React context. None for a symbol with no description: nothing tells two of them apart.
 */
function idOf(key: string | symbol): number | undefined {
  if (typeof key === 'symbol' && !key.description) return undefined;
  return 2 ** 32 + shortHash(String(key));
}

/** The kit name of the component a fiber stands for. */
function nameOf(fiber: unknown): string | undefined {
  const own = kitName(at(fiber, 'elementType')) ?? kitName(at(fiber, 'type'));
  if (own !== undefined) return own;
  // Inside another Vue component it is drawn from its node, not through what the kit exports.
  const made = bridged.get(at(at(at(fiber, 'pendingProps'), 'vnode'), 'type'));
  return made === undefined ? undefined : kitName(made);
}

/** The name of the nearest kit component at a fiber or above it; undefined under none. */
export function holderOf(fiber: unknown): string | undefined {
  for (let up = fiber; typeof up === 'object' && up !== null; up = at(up, 'return')) {
    const name = nameOf(up);
    if (name !== undefined) return name;
  }
  return undefined;
}

/** The kit name the example writes a fiber's component under, which then holds a mark of that name. */
function writtenAs(fiber: unknown): string | undefined {
  const own = nameOf(fiber);
  if (own === undefined) return undefined;
  const props = at(fiber, 'pendingProps');
  // Inside a Vue component the view that draws it holds what the example wrote.
  const mark = String(at(at(props, 'data-ks-written') ?? props, 'data-ks'));
  return [own, ...kitAliases(own)].find((name) => mark.endsWith(`:${name}`));
}

/** Notes a provider under the nearest kit component at `fiber` or above it, and what draws that one. */
function noteProvided(
  fiber: unknown,
  id: number,
  provides = providedIn,
  through = providedThrough,
): void {
  const holder = holderOf(fiber);
  if (holder === undefined) return;
  add(provides, holder, id);
  for (let up = fiber; typeof up === 'object' && up !== null; up = at(up, 'return')) {
    const name = writtenAs(up);
    if (name === undefined) continue;
    if (name !== holder && !kitAliases(holder).includes(name)) add(through, name, id);
    return;
  }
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

/** What a person sees with no text in it: a graphic, a part of a drawing, a control. */
const SEEN = 'svg, svg *, img, canvas, video, input, select, textarea, button, progress, meter';

/** A text with a box, or an element that is or holds one, a graphic or a control. */
function shows(node: Element | Text): boolean {
  if (node instanceof Text) return boxed(node);
  if (node.matches(SEEN) && boxed(node)) return true;
  if ([...node.querySelectorAll(SEEN)].some(boxed)) return true;
  const texts = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
  while (texts.nextNode() !== null) if (boxed(texts.currentNode as Text)) return true;
  return false;
}

/** One walk of the drawn tree in document order: what it says of each kit component mounted in it, with what each missed. */
function readTree(): Omit<ContextReads, 'missing'> {
  const misses = Object.fromEntries(missedIn);
  const provides = new Map(providedIn);
  const through = new Map(providedThrough);
  const rendered: Record<string, string> = {};
  const hosts: Record<string, string[]> = {};
  const roles: Record<string, string> = {};
  /** Each kit name to its first element in layout. */
  const first = new Map<string, Element>();
  /** The kit names with something of their own that `shows`. */
  const seen = new Set<string>();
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
    if (id !== undefined) noteProvided(fiber, id, provides, through);
    const node = at(fiber, 'stateNode');
    const unseen = above.filter((name) => !seen.has(name));
    if (unseen.length > 0 && (node instanceof Element || node instanceof Text) && shows(node)) {
      for (const name of unseen) seen.add(name);
    }
    if (node instanceof Element) {
      const tag = node.tagName.toLowerCase();
      const laid = rectsOf(node).length > 0;
      for (const name of above) {
        const tags = hosts[name] ?? [];
        if (!tags.includes(tag)) hosts[name] = [...tags, tag].sort();
        if (laid && !first.has(name)) {
          first.set(name, node);
          rendered[name] ||= tag;
          const role = node.getAttribute('role');
          if (role !== null) roles[name] = role;
        }
      }
    } else if (node instanceof Text && rectsOf(node).length > 0) {
      for (const name of above) rendered[name] ||= '#text';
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
  const blank = Object.keys(rendered).filter((name) => rendered[name] !== '' && !seen.has(name));
  const silent = blank.filter((name) => first.get(name)?.matches(LIVE));
  // One function exported under two names is read under the last; the other names get the same
  // reads, but not `provides` or `through` (two holders for one provider would double the trial). Two different
  // functions that draw the same are not covered.
  for (const name of Object.keys(rendered)) {
    for (const alias of kitAliases(name)) {
      rendered[alias] = rendered[name] as string;
      hosts[alias] = hosts[name] as string[];
      if (name in misses) misses[alias] = misses[name] as number[];
      if (name in roles) roles[alias] = roles[name] as string;
      if (silent.includes(name)) silent.push(alias);
      if (blank.includes(name)) blank.push(alias);
    }
  }
  return {
    misses,
    provides: Object.fromEntries(provides),
    through: Object.fromEntries(through),
    rendered,
    hosts,
    silent,
    blank,
    roles,
  };
}

const create = callable(react.createContext);
const read = callable(react.useContext);
const use = callable(react.use);
if (create !== undefined && read !== undefined) {
  react.createContext = (fallback: unknown, ...rest: unknown[]): unknown => {
    const context = create(fallback, ...rest);
    const id = created++;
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

Object.assign(reader, {
  own: (...made) => {
    for (const context of made) {
      contexts.delete(context);
      providers.delete(at(context, 'Provider'));
    }
  },
  bridged: (component, made) => {
    bridged.set(component, made);
  },
  missed: (key) => {
    const id = idOf(key);
    if (id !== undefined) noteMissed(id);
  },
  provided: (key) => {
    const id = idOf(key);
    if (id !== undefined) noteProvided(renderingFiber(), id);
  },
} satisfies Omit<Reader, 'held'>);

(globalThis as { __KITVAS_CONTEXTS__?: () => ContextReads }).__KITVAS_CONTEXTS__ = () => ({
  missing: [...missing],
  ...readTree(),
});
(globalThis as { __KITVAS_CONTEXTS_CLEAR__?: () => void }).__KITVAS_CONTEXTS_CLEAR__ = () => {
  missing.length = 0;
  missedIn.clear();
  providedIn.clear();
  providedThrough.clear();
};
