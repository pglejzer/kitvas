# 0184. Nuxt's own code runs in the page

Date: 2026-12-25. Status: accepted. Builds on ADR 0183. Plan 72.

## Context

The components of a Nuxt project lean on Nuxt itself: its link, its state, its runtime configuration, what the project's plugins provide. Those functions import modules that only Nuxt's build makes, which are not on disk, and they need an application that Nuxt's build starts. So a folder of a Nuxt project did not run as a folder of any other Vue project does (ADR 0183).

## Decision

- **The functions are Nuxt's own, from the project's installed package.** Only the modules its build would make are stood in for (`src/render/adapters/nuxt-names.ts`): a file the build wrote into `.nuxt` comes first, the router, the fetch and the head get a few lines over Nuxt's own dependencies, and every other one holds build settings, each of them off. `#imports` and `#components` give a file the names it takes of them, by the type files Nuxt writes.
- **The kit's application gets a Nuxt app** (`client/vue/nuxt.ts`, imported as `kitvas-nuxt`): a router with its address in memory, the public runtime configuration and the project's plugins, without those of the server and those of Nuxt that serve a page.
- **The sheets and the public runtime configuration are read from `nuxt.config` as text.** A value that is not written out is left out.

## Turned down

- **Copies of Nuxt's functions written by kitvas.** A table of one framework's API that ages with each release and answers otherwise than the project's own version.
- **Running Nuxt's build, or its configuration.** The reason of ADR 0183 stands: no code of the project runs outside the browser.
- **Every name in `#imports`.** The lists name modules of the server too, which do not run in a page.

## Consequences

- The project must be prepared once (`npx nuxt prepare`): without `.nuxt/tsconfig.json`, `kit new` and `kit compile` refuse the folder and say so.
- Not covered: the key Nuxt's build adds to a `useState` or `useAsyncData` call that has none; pages, layouts and middleware; a module's own virtual files, which are read as settings that are off; a build folder with another name than `.nuxt`; a value of the runtime configuration given by the environment.
- A request to the project's own server has no answer in a draft, so a component that fetches shows what it shows while it waits or when it fails.
