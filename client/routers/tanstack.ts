// The root TanStack Router's hooks and links need, in a page: a router with no routes of the
// project, at an address kept in memory that starts at `/`.

import { type ComponentType, createElement, type ReactNode } from 'react';
import { give } from './root.ts';

type Values = Record<string, unknown>;
/** The options of `useParams` and `useSearch`. */
type Read = { select?: (values: Values) => unknown; shouldThrow?: boolean } | undefined;
type ReadHook = (read: Read) => unknown;

/** What is taken of `@tanstack/react-router`. */
export type TanStackRouter = {
  RouterContextProvider: ComponentType<{ router: unknown; children?: ReactNode }>;
  createMemoryHistory: () => { subscribe: (moved: () => void) => void };
  createRootRoute: () => unknown;
  createRouter: (options: { routeTree: unknown; history: unknown }) => {
    load: () => Promise<void>;
  };
  useLocation: () => { search: Values };
  useParams: ReadHook;
  useSearch: ReadHook;
};

/** Reads the route the caller stands in; where it stands in none, which throws, `rest` answers. */
const inRoute =
  (hook: ReadHook, useRest: () => Values): ReadHook =>
  (read) => {
    const found = hook({ ...read, shouldThrow: false });
    const rest = useRest();
    return found ?? (read?.select ? read.select(rest) : rest);
  };

const PARAMS: Values = {};

/** Gives the page its root, and answers the hooks that read the values of a route. */
export function take(real: TanStackRouter) {
  const history = real.createMemoryHistory();
  const router = real.createRouter({ routeTree: real.createRootRoute(), history });
  history.subscribe(() => void router.load());
  give('tanstack', ({ children }) =>
    createElement(real.RouterContextProvider, { router }, children),
  );
  return {
    useParams: inRoute(real.useParams, () => PARAMS),
    useSearch: inRoute(real.useSearch, () => real.useLocation().search),
  };
}
