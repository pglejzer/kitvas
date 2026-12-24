# 0183. A build configuration is read as text

Date: 2026-12-24. Status: accepted. Changes ADR 0092 in part: the aliases and the added Sass text of a build configuration are read, so `resolve` of kit.json says only what that cannot. Builds on ADR 0180. Plan 72.

## Context

A person's own `.vue` files could become a kit only as an agent's React copy, while a Vue package ran its own code with no agent (ADR 0180). Their imports and sheets also lean on the project's build: its aliases, the Sass put before every sheet, and names and components given without an import. ADR 0092 had the person declare in `resolve` of kit.json what the build configuration says.

## Decision

- **A folder of `.vue` files runs its own code as a package does.** `kit new <id> --from code:<folder>` compiles it at once with no agent, `kit compile` reads it again, Vue draws each original and `kit verify` compares. Its source in kit.json is `code` with `runs: "vue"`. What the project's application registers and the page-wide styles of its root component come too. A folder with no `.vue` file goes the old way.
- **The build configuration is parsed as text, never run** (`readBuildConfig`, `src/shared/project/build-config.ts`). The first of the `vite`, `vue`, `nuxt`, `electron.vite`, `webpack`, `rspack`, `rsbuild` and `craco` configuration files gives the aliases and the Sass text of `additionalData` or `prependData`. Both go into the record of ADR 0092, where a pattern of the tsconfig or of `resolve` comes first.
- **Names the build gives without an import are read from the type files it writes** (`readGlobalNames`, `src/shared/project/global-names.ts`). Each file that reads such a name and does not declare it gets the import, on its first line. A component keeps the name the project calls it by.

## Turned down

- **Running the project's bundler configuration.** The reason of ADR 0092 stands: no code of the project runs outside the browser.
- **The bundler's `inject` for the global names.** One module that imports all of them breaks every page when one name does not resolve, and it changes the order of the first modules.
- **Type shadows written into the project for `vue-tsc`.** kitvas writes nothing into the project; the types stand in the kit's `generated/`.
- **An agent that rewrites each component as React.** Slow, costly and different each time.

## Consequences

- Vue 3 only. Vue must be installed in the project, and a browser is needed.
- Not read: `lang="tsx"` and `lang="jsx"` scripts and a path with a space. A change of a file outside the folder does not start a new compile by itself.
- `resolve.alias` stays for what the parse cannot say: an alias object kept in a constant, an alias made by a function of the project, a glob or a condition.
- A build's cache key does not count the build configuration, so a change of it shows after the next change of a file.
