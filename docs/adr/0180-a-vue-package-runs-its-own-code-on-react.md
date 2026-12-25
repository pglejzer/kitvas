# 0180. A Vue package runs its own code on React

Date: 2026-12-24. Status: accepted. Changes ADR 0112 in part: a Vue package compiles too, and its components are not translated. Builds on ADRs 0112 and 0139. Plan 71.

## Context

An installed Angular package compiles into a kit with no agent (ADR 0112). A Vue 3 component package had no such way. It ships compiled render functions and composables, and a draft is React, with every element one that the editor can take hold of.

## Decision

`kit new <id> --from code:npm:<package>`, and `kit compile` later, learn a Vue 3 package with no agent.

- **The package's own Vue code runs on React.** `client/vue/` is a runtime that carries out Vue's component model (setup, reactivity from Vue itself, slots, provide and inject, directives, transitions, Teleport, KeepAlive, Suspense) and draws with React elements.
- **Two names in a bundle** (`src/render/adapters/vue-names.ts`): an import of `vue` leads to `client/vue/vue.ts`, and `kitvas-vue` is the bridge. `onReact(Component)` makes a React component, and `app.use(plugin)` sets the package up.
- **A kit holds one thin file for each component,** plus `components/vue-app.ts` with what an application gives the package. What the project's own application installs is read from its code.
- **The facts come from a run.** The package's modules are run once in a page to list its components, props, defaults and plugins (`client/starters/vue-facts.ts`, `src/checks/app/reference/package-facts.ts`). Examples come from the types and are tried in the catalog, as for React packages.
- **Vue itself draws each original** (`vue: 'own'`), and `kit verify` compares the kit with it.

## Turned down

- **Translating each component's code to React, as the Angular compiler does.** A Vue package ships compiled render functions and composables, so a translation would rewrite Vue's reactivity in every component and lose what the translator does not know.
- **Vue's own renderer mounted inside React, an island for each component.** Slots, context and the editor's element marks would stop at each island, and every element must stay a React element that the editor can take hold of.
- **An agent that rewrites the components by hand.** Slow, costly and different each time.

## Consequences

- Vue 3 only. The package must be installed in the project, with `vue`, and a browser is needed.
- kitvas has a runtime of Vue's component model to keep (`client/vue/`).
