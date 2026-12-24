# 0181. A kit's tokens are read from its drawn pages

Date: 2026-12-24. Status: accepted. Changes ADRs 0126 and 0142 in part: a kit that runs its source's code takes its base from the pages of its examples, not from the text of a sheet. Builds on ADR 0180. Plan 71.

## Context

A kit compiled from a React or a Vue package had components and examples and an empty token file, so a draft made with it had no colour, space or font of the package to use. ADR 0126 reads a theme from a sheet that holds only custom properties of the root. Most packages ship none: they mix the theme with component rules, put it in layers, keep a colour as bare channels (`24, 103, 192`, read as `rgb(var(--x))`), or write their sheet at run time.

## Decision

- **The trial of `kit compile` reads the theme from the pages it draws** (`readRootProperties` of `src/checks/adapters/browser/playwright-vars.ts`): each custom property declared by a rule whose selector matches `html` or `body` and not the `head`, with its computed value on the body. One rule covers static, layered and run-time sheets, and every `var()` is resolved.
- **It does so only for a kit whose token file is empty,** in a compile of the whole kit. Tokens a kit has are never changed.
- **A property counts when more than half of the shown pages hold it.** A component's own properties are left out: those named after a component of the kit whose values are of more than one type (`src/kit/domain/base/drawn-theme.ts`).
- **A property of bare channels becomes a colour token with no entry in the map,** because a `var()` of it is no colour.
- **The page sheet is written only when the page has no font.** Its font is the theme's, else the system's.
- **`kit verify` holds the mapped tokens of every kit that runs its source,** a Vue package's too, to what the page reads.
- **A font token whose stack opens with a system's font is not judged.** A package lists the fonts of several systems, and no machine has them all.

## Turned down

- **Reading the text of the package's sheets,** as ADR 0126 does for a theme sheet. A sheet with at-rules or component rules is refused there, and no `var()` is resolved.
- **Reading the root in the package's own run** (`client/starters/vue.ts`) and running the package twice. It serves Vue alone and is slower; the trial opens every example already.

## Consequences

- React kits get tokens too, so their step `tokens` starts to run.
- A property of no token type (an opacity, a plain number, a `calc()`) gives no token.
- A channel token is a fixed value: it does not follow a change of the package's theme.
- Sheets a page adopts from script (`adoptedStyleSheets`) are not read.
- A font stack that names a web font behind the systems' fonts needs that web font on the page or on the machine.
