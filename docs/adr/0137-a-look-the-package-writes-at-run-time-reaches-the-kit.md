# 0137. A look the package writes at run time reaches the kit

Date: 2026-12-05. Status: accepted. Changes ADR 0126 in part (`kit compile` may write a base) and builds on ADR 0119. Plan 45.

## Context

Some component packages have no theme sheet and declare no styles on their components. Each component's code writes `<style>` elements into the page's head when it starts. The theme is a set of design tokens that the application passes to the package's provider function (`provideX({ theme: { preset } })`), and the package writes those tokens as custom properties of the page's root.

The package's run called each provider function with no argument, so no theme was ever given. Only the originals' pages loaded what the run wrote (`originals/package.css`). The copies had none of it, and the base (ADR 0126) found no theme because it reads only the package's `.css` files. Measured on a real package of this build: 565 differences of display, size, border and background, no tokens, and the page's base missing.

## Decision

- **The run makes the provider calls the project makes.** `kit compile` reads each call of a provider function the package exports from the files under the project's `src/` folder. It takes the call, the imports it uses (a relative one as an absolute path) and the file's top-level constants it uses. The run's page makes that call in place of the call with no argument (`src/kit/domain/provider-calls.ts`, `src/kit/app/project-calls.ts`, `entrySource` in `src/checks/app/reference-run.ts`, `packageProviders` in `client/starters/angular-mount.ts`). A provider the project does not call is still called with no argument when it takes none.
- **The sheets the package writes itself reach the copies.** The run answers `written`: each style element added during the run that the framework's own styles host does not hold. The kit keeps them as `styles/package.css`, listed in `runtime.styles.files` and `source.styles`. A run that writes none gives no such sheet.
- **A theme among them is the base.** A kit with no `tokens.cssVars` takes the custom properties of the written sheets that only set them on the root (`:host` counts as a root), together in page order. From them it makes the tokens, the map and the page sheet, with the same code as `kit new` (`writtenBase`, `baseFiles` in `src/kit/app/new-base.ts`).

## Turned down

- **Keeping the provider called with no argument.** The package draws without its tokens, so the copy is compared with a look nobody's application has.
- **Following the application's entry (`main.ts`, the workspace file) to its config.** That needs the framework's build model. The files under `src/` hold the call in the projects the framework's own tools make.
- **Bundling the project's config file whole into the run.** It imports the application's routes and components, which the run cannot build.
- **Giving the copies everything the run's page held.** That includes the framework's own component sheets, which the compiler already compiles, so a kit whose look sits in its components' styles would get every rule twice.

## Consequences

- A project that sets its theme in another folder, or under a name the package does not export, gets the no-argument call and no theme, as before.
- Once a kit has `tokens.cssVars`, later compiles do not refresh its tokens. A changed theme still reaches the copies through `styles/package.css`.
- The styles host is read through a member the framework does not make public. A version that keeps its elements otherwise answers no written sheet, so nothing is wrongly given to the copies.
