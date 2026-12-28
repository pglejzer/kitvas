// What stands around a page for the routers its code imports: their hooks and links throw without
// one. Each file beside this gives the root of one router; `src/render/adapters/router-names.ts` has
// a page that imports the router load that file, so a page that uses none has nothing around it.

import { type ComponentType, createElement, type ReactNode } from 'react';

export type Root = ComponentType<{ children?: ReactNode }>;

const roots = new Map<string, Root>();

/** Puts `root` around the page; a later one of the same router takes its place. */
export function give(router: string, root: Root): void {
  roots.set(router, root);
}

/** The page in the root of each router its code imports. */
export const Routed: Root = ({ children }) =>
  [...roots.values()].reduce<ReactNode>((held, root) => createElement(root, null, held), children);
