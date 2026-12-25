# Rules for learners: the project's files

Read by the `learner` agent beside `learn.md`.

## How the project finds its files

kitvas builds and type-checks the project's own files that a kit uses (a repo kit's components, a theme module, a style file), so their imports and types must mean what they mean in the project. kitvas reads the project's `tsconfig.json` (or `jsconfig.json`) by itself: `baseUrl`, `paths`, the configs it extends or references, and the type files (`.d.ts`) its `include` and `files` take in. `resolve` in kit.json holds only what that file does not say. Its shape is in `reference/kit.schema.json`.

- L35b: From the build configuration at the project's root kitvas also reads aliases with a plain path, and the text put before each Sass sheet. When the kit uses files of the project, write the rest. `resolve.roots`: folders an import without `./` starts from, in scripts and in Sass (`resolve.modules: ["src", "node_modules"]`, a Sass `loadPaths` or `includePaths`), as `"roots": ["src"]`; never `node_modules`. `resolve.alias`: a name whose path is computed, or that stands in another file (`next.config.*`, a Babel module resolver), as `"alias": { "@": "src" }`.
- L35c: `resolve.types` names the type files that give a library's or a component's types more values (`declare module '@acme/ui/Button'`, `declare global`) when the tsconfig's `include` does not take them in. A `.ts` module that holds such a `declare module` goes there too when nothing the kit imports reaches it (a theme file). A folder stands for its `.d.ts` files: `"types": ["src/types/ui.d.ts", "typings"]`.
- L35d: Every path in `resolve` is a project path: from the project's root, forward slashes, no `./`, no `..`. Write only folders and files you saw on disk, and only names you read in the build configuration. Never repeat what `tsconfig.json` says. A kit whose components, provider, bindings and style imports all come from packages needs no `resolve`, and an installed package resolves from `node_modules` with no entry.
