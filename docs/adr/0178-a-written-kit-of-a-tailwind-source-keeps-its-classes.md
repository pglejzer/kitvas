# 0178. A written kit of a Tailwind source keeps its classes

Date: 2026-12-24. Status: accepted. Changes ADR 0035 in part: a component written from a Tailwind source has utility classes, not a CSS Module with `var(--kit-*)`. Builds on ADRs 0034 and 0093.

## Context

A `code` kit is written by an agent from a project's code that is not React (ADR 0093). The written-kit rules were made for sources with no build: each component has a CSS Module and takes its values from `var(--kit-*)` (ADR 0035). A source styled with Tailwind carries its look in classes its own build turns into CSS, so an agent had to break either these rules or the learner's Tailwind rules.

## Decision

- **The copy keeps the source's classes,** built by the project's own Tailwind (`runtime.styles.tailwind.entry`), as a kit of a React folder does.
- **Tokens are the theme's variables,** mapped in `json/css-var-map.json`; a dark variant is a theme.
- The rules are in `reference/write-kit-code-packages.md`.

## Turned down

- **The classes rewritten as CSS Modules over tokens.** It can match the original, but variants, breakpoints and `dark:` are translated by hand, and drafts of such a kit would not write classes as the person's app does.

## Consequences

- A component of such a kit has no CSS Module, and drafts of the kit write utility classes.
- `kit verify` reads no map of a written kit, so a wrong name in `json/css-var-map.json` is not found there.
