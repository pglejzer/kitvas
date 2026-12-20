// What a catalog page reads of React's contexts, for `kit verify` and the trial of `kit compile`
// (`InspectReport.contexts`). The catalog's entry imports this file before the kit, so every
// context the kit creates goes through `createContext` wrapped here and is numbered in creation
// order, the same on every page of one catalog. A read through `useContext` or `use` that returns
// the default with no provider of the context above the component reading it is noted, once, in
// read order, until `__KITVAS_CONTEXTS_CLEAR__()` empties the noted reads: a page kept loaded calls
// it before each example it draws, while the ids stay. `__KITVAS_CONTEXTS__()` walks the drawn tree
// from `#root` and lists each provider under the nearest kit component above it.
//
// The page reaches React through the default import: esbuild binds it to React's CommonJS exports
// object, which every importer reads at call time, so a function put on it here is the one the
// kit calls. Nothing changes a value React hands back. A field React does not have (another
// version, a production build) makes the read skip, never throw.

import React from 'react';
import { kitName } from '../../../jsx/kit-name.ts';

type Call = (...args: unknown[]) => unknown;

/** What the page answers `kit verify`'s inspect. */
export type ContextReads = { missing: number[]; provides: Record<string, number[]> };

const react = React as unknown as Record<string, unknown>;

/** Each context created on the page, to its id and default. */
const contexts = new Map<unknown, { id: number; fallback: unknown }>();
/** Each context's provider (React 19: the context itself), to the context's id. */
const providers = new Map<unknown, number>();
const missing: number[] = [];

/** A field of an object; undefined for anything else. */
function at(value: unknown, name: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[name]
    : undefined;
}

const callable = (value: unknown): Call | undefined =>
  typeof value === 'function' ? (value as Call) : undefined;

/** The fiber React renders now: its owner in a development build of React 18 or 19. */
function renderingFiber(): unknown {
  const owner18 = at(
    at(react.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED, 'ReactCurrentOwner'),
    'current',
  );
  if (owner18 !== undefined && owner18 !== null) return owner18;
  const dispatcher = at(react.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE, 'A');
  return callable(at(dispatcher, 'getOwner'))?.call(dispatcher);
}

/** Notes a read of a known context that returned its default with no provider above. */
function noteRead(context: unknown, value: unknown): void {
  const known = contexts.get(context);
  if (known === undefined || !Object.is(value, known.fallback) || missing.includes(known.id)) {
    return;
  }
  const fiber = renderingFiber();
  if (typeof fiber !== 'object' || fiber === null) return;
  for (let up = at(fiber, 'return'); typeof up === 'object' && up !== null; up = at(up, 'return')) {
    if (providers.get(at(up, 'type')) === known.id) return;
  }
  missing.push(known.id);
}

/** The name of the nearest kit component above a fiber; undefined under none. */
function holderOf(fiber: unknown): string | undefined {
  for (let up = at(fiber, 'return'); typeof up === 'object' && up !== null; up = at(up, 'return')) {
    const name = kitName(at(up, 'elementType')) ?? kitName(at(up, 'type'));
    if (name !== undefined) return name;
  }
  return undefined;
}

/** Each kit name to the ids of the contexts provided nearest under it in the drawn tree, sorted. */
function provides(): Record<string, number[]> {
  const found: Record<string, number[]> = {};
  const container = document.getElementById('root');
  const key =
    container === null
      ? undefined
      : Object.keys(container).find((name) => name.startsWith('__reactContainer$'));
  const first = key === undefined ? undefined : at(container, key);
  // The container keeps the first root fiber; the tree drawn now hangs from its root's `current`.
  const stack: unknown[] = [at(at(first, 'stateNode'), 'current')];
  while (stack.length > 0) {
    const fiber = stack.pop();
    if (typeof fiber !== 'object' || fiber === null) continue;
    const id = providers.get(at(fiber, 'type'));
    const name = id === undefined ? undefined : holderOf(fiber);
    if (id !== undefined && name !== undefined) {
      const ids = found[name] ?? [];
      if (!ids.includes(id)) found[name] = [...ids, id].sort((a, b) => a - b);
    }
    stack.push(at(fiber, 'sibling'), at(fiber, 'child'));
  }
  return found;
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
  provides: provides(),
});
(globalThis as { __KITVAS_CONTEXTS_CLEAR__?: () => void }).__KITVAS_CONTEXTS_CLEAR__ = () => {
  missing.length = 0;
};
