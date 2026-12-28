# 0190. A page stands in the root of each router its code imports

Date: 2026-12-28. Status: accepted. Builds on ADR 0189.

## Context

The hooks and links of React Router, TanStack Router and Gatsby throw with no router above them. An app puts that router in its root file, and a draft or a kit's example has no app. The compile takes the providers of the root file by their names (`…Provider`), which leaves out `BrowserRouter`, and the value of a `RouterProvider` is made in code it does not run.

## Decision

- **The package's own router stands around the page** (`client/routers/`): each with an address in memory that starts at `/`, one route that takes every address, and none of the project's routes. React Router gets a data router, since `useFetcher` and `useBlocker` throw in any other; versions without one get `MemoryRouter`.
- **A page gets it by the import.** A module of a router, as a page takes it, hands its root over (`src/render/adapters/router-names.ts`), and `Routed` stands around every other provider in a project that has such a package (`mountProviders`). A page that imports none gets nothing around it, and kit.json names nothing.
- **A component that brings its own React Router keeps it.** The package lets no router stand inside another, so each one it exports starts as if nothing stood around it.
- **Gatsby's own file is replaced.** `gatsby` imports what its build writes. Its links are the ones of `gatsby-link`; a query of its data answers with an empty object.

## Turned down

- **The hooks answered by kitvas, as for Next.js.** These routers work in any page once a root stands there, and their links read the same contexts, so the project's own version can run.
- **A `MemoryRouter` in kit.json, written by the compile.** Every kit learned before would need a new compile, and `react-router/dom` and data hooks more than a name and strings.
- **The project's own routes.** They bring its pages, its loaders and its server.

## Consequences

- The values of a route are empty: `useParams` gives no parameter of the project's, `useLoaderData` nothing, and a hook that names a route of React Router fails.
- `useParams` and `useSearch` of TanStack Router answer outside a route; `getRouteApi` does not.
- In the studio a press on a link still loads nothing (`client/frame/page/links.ts`); a call of the router moves the page.
- A component that reads fields of Gatsby's data fails on the first one that is missing.
