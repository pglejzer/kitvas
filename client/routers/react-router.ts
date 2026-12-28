// The root React Router's hooks and links need, in a page: one route that takes every address and
// draws the page, at an address kept in memory that starts at `/`.

import type { ReactNode } from 'react';
import { type ComponentType, type Context, createContext, createElement, useContext } from 'react';
import { give, type Root } from './root.ts';

type Props = Record<string, unknown>;

/** What is taken of `react-router` or `react-router-dom`; an older version lacks some. */
export type ReactRouter = {
  BrowserRouter?: ComponentType<Props> | undefined;
  HashRouter?: ComponentType<Props> | undefined;
  MemoryRouter?: ComponentType<Props> | undefined;
  RouterProvider?: ComponentType<Props> | undefined;
  createMemoryRouter?: ((routes: Props[]) => unknown) | undefined;
  useRouteError?: (() => unknown) | undefined;
  UNSAFE_LocationContext?: Context<unknown> | undefined;
  UNSAFE_RouteContext?: Context<unknown> | undefined;
};

const Page = createContext<ReactNode>(null);

/** With a data router: `useFetcher`, `useBlocker` and the like throw in any other. */
function dataRoot(
  create: NonNullable<ReactRouter['createMemoryRouter']>,
  Provider: ComponentType<Props>,
  useRouteError: () => unknown,
): Root {
  const Shown = (): ReactNode => useContext(Page);
  // The router would draw a page of its own for an error; the page's error is kitvas's to report.
  const Thrown = (): ReactNode => {
    throw useRouteError();
  };
  const router = create([
    {
      path: '*',
      element: createElement(Shown),
      errorElement: createElement(Thrown),
      // A form that posts is an error where its route has none.
      action: () => null,
    },
  ]);
  return ({ children }) =>
    createElement(Page.Provider, { value: children }, createElement(Provider, { router }));
}

/**
 * Gives the page its root, and answers the package's routers for the code that brings its own: a
 * router throws inside another one, so each starts as if nothing stood around it.
 */
export function take({
  createMemoryRouter,
  useRouteError,
  UNSAFE_LocationContext: Location,
  UNSAFE_RouteContext: Route,
  ...own
}: ReactRouter) {
  if (createMemoryRouter && own.RouterProvider && useRouteError) {
    give('react-router', dataRoot(createMemoryRouter, own.RouterProvider, useRouteError));
  } else if (own.MemoryRouter) give('react-router', own.MemoryRouter);
  const apart = (Own: ComponentType<Props> | undefined): ComponentType<Props> | undefined =>
    Own && Location && Route
      ? (props) =>
          createElement(
            Location.Provider,
            { value: null },
            createElement(
              Route.Provider,
              { value: { outlet: null, matches: [], isDataRoute: false } },
              createElement(Own, props),
            ),
          )
      : Own;
  return {
    BrowserRouter: apart(own.BrowserRouter),
    HashRouter: apart(own.HashRouter),
    MemoryRouter: apart(own.MemoryRouter),
    RouterProvider: apart(own.RouterProvider),
  };
}
