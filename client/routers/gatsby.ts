// What Gatsby's build and its own root give the components of a project, in a page: the root its
// router's hooks need, at an address kept in memory that starts at `/`, and the names of `gatsby`
// beside its links. A page has no data of Gatsby's queries: each answers with nothing in it.

import { type ComponentType, createElement, type ReactNode } from 'react';
import { give } from './root.ts';

type History = { navigate: (to: string, options?: unknown) => Promise<void> };

/** What is taken of Gatsby's router. */
export type ReachRouter = {
  LocationProvider: ComponentType<{ history: History; children?: ReactNode }>;
  createHistory: (source: unknown) => History;
  createMemorySource: (path: string) => unknown;
};

const none = (): void => {};

/** Gives the page its root, and the globals Gatsby's links call. */
export function take({ LocationProvider, createHistory, createMemorySource }: ReachRouter): void {
  const history = createHistory(createMemorySource('/'));
  give('gatsby', ({ children }) => createElement(LocationProvider, { history }, children));
  Object.assign(globalThis, {
    ___loader: { enqueue: none, hovering: none },
    ___navigate: history.navigate,
  });
}

export const graphql = (text: TemplateStringsArray): string => text.join('');
export const useStaticQuery = (): Record<string, unknown> => ({});
export const StaticQuery = ({
  render,
  children = render,
}: Record<'render' | 'children', ((data: Record<string, unknown>) => ReactNode) | undefined>) =>
  children?.({});
export const Slice = (): null => null;
export const Script = (): null => null;
export const PageRenderer = (): null => null;
export const prefetchPathname = none;
export const useScrollRestoration = () => ({ ref: { current: null }, onScroll: none });
