// The router of a Next.js project's components in a page. Next's own needs the root its server
// makes; here the address starts at `/` and is kept in memory, because a page of kitvas has an
// address of its own. `src/render/adapters/next-names.ts` gives these names to `next/navigation`
// and `next/router`.

import { type ComponentType, createElement, useMemo, useSyncExternalStore } from 'react';

/** Where a push leads: an address, or its parts as `next/router` takes them. */
type Target = string | { pathname?: string | null; query?: Record<string, string> };

let now = new URL('http://localhost/');
const before: URL[] = [];
const after: URL[] = [];
const listeners = new Set<() => void>();

function show(next: URL): void {
  now = next;
  for (const tell of listeners) tell();
}

/** The address `to` names, read from the one that shows; `undefined` for another site's. */
function pageOf(to: Target): URL | undefined {
  const href =
    typeof to === 'string'
      ? to
      : `${to.pathname ?? ''}${to.query ? `?${new URLSearchParams(to.query)}` : ''}`;
  const next = new URL(href, now);
  return next.origin === now.origin ? next : undefined;
}

function step(from: URL[], to: URL[]): void {
  const next = from.pop();
  if (next === undefined) return;
  to.push(now);
  show(next);
}

const none = (): void => {};

/** One object for both of Next's routers: it stays the same, so an effect that names it runs once. */
export const Router = {
  push(to: Target): Promise<boolean> {
    const next = pageOf(to);
    if (next !== undefined) {
      before.push(now);
      after.length = 0;
      show(next);
    }
    return Promise.resolve(true);
  },
  replace(to: Target): Promise<boolean> {
    const next = pageOf(to);
    if (next !== undefined) show(next);
    return Promise.resolve(true);
  },
  back: () => step(before, after),
  forward: () => step(after, before),
  refresh: none,
  reload: none,
  prefetch: () => Promise.resolve(),
  beforePopState: none,
  events: { on: none, off: none, emit: none },
};

const read = (): URL => now;

function subscribe(tell: () => void): () => void {
  listeners.add(tell);
  return () => listeners.delete(tell);
}

const useAddress = (): URL => useSyncExternalStore(subscribe, read, read);

const PARAMS: Record<string, string> = {};
const SEGMENTS: string[] = [];

export const useRouter = (): typeof Router => Router;
export const usePathname = (): string => useAddress().pathname;
export const useSearchParams = (): URLSearchParams => useAddress().searchParams;
export const useParams = (): Record<string, string> => PARAMS;
export const useSelectedLayoutSegments = (): string[] => SEGMENTS;

/** `useRouter` of `next/router`, which also tells the address. */
export function usePagesRouter() {
  const url = useAddress();
  return useMemo(
    () => ({
      ...Router,
      route: url.pathname,
      pathname: url.pathname,
      asPath: url.pathname + url.search + url.hash,
      query: Object.fromEntries(url.searchParams),
      basePath: '',
      isReady: true,
      isFallback: false,
      isPreview: false,
    }),
    [url],
  );
}

export const withRouter =
  <Props extends object>(
    Shown: ComponentType<Props & { router: ReturnType<typeof usePagesRouter> }>,
  ): ComponentType<Props> =>
  (props) =>
    createElement(Shown, { ...props, router: usePagesRouter() });
