# 0126. A compiled kit's base comes from the package's theme sheet

Date: 2026-12-04. Status: accepted, changed in part by ADR 0181. ADR 0142 changed it in part before. Builds on ADR 0112. Plan 45.

## Context

`kit new <id> --from code:npm:<package>` compiled the components, but left the kit's base to an agent: the theme file, the tokens and the page sheet. The lab's "no agent" measure copied that base from an agent-written kit, so it was not free of agents.

## Decision

- **kitvas reads the package's own style files** (`packageStyles(name)` on the project-files port) and takes as the theme sheet a `.css` whose every rule is for `html`, `:root` or `body` and sets only custom properties (`src/kit/domain/base/theme-sheet.ts`: `splitTop`, `themeProperties`).
- **Each custom property becomes a token typed by its value** (`src/kit/domain/base/value-types.ts`, `typedValue`: color, shadow, font, lineHeight, fontSize, space, fontWeight, radius).
  - The tokens are mapped through `tokens.cssVars.map` in `json/css-var-map.json`, with the common prefix kept (`src/kit/domain/base/theme-tokens.ts`).
- **A page sheet `styles/page.css`** sets the body's margin to 0 and its font to the body font property.
- **`newCompiledKit` writes the base before it compiles** (`src/kit/app/new-base.ts`: `packageBase`, `withBase`).
- **With no theme sheet**, the tokens stay empty and the CLI says so (`kits.new.noTheme`).

## Turned down

- **An agent writing the base** (the learn skill's step). The hard goal is a compiler that needs no agent.

## Consequences

- Measured on the lab's package: one theme sheet of 165 properties gave 134 tokens and the prefix `--mat-sys-`.
- A fresh run (`kit new`, compile, whole verify, no file from any agent) passed 97 of 103 components.
