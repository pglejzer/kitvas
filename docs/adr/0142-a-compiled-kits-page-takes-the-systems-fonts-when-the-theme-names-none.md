# 0142. A compiled kit's page takes the system's fonts when the theme names none

Date: 2026-12-07. Status: accepted, changed in part by ADR 0181. Changes ADR 0126 in part: the page sheet's font when the theme names no family of its own. Plan 45.

## Context

ADR 0126 makes a compiled kit's page sheet `styles/page.css` set the body's margin to 0 and its font to the theme's body font property. A theme may name no family of its own: it leaves the font to the app that uses it, with a CSS-wide keyword such as `inherit`, or names none at all. Measured on 2026-12-07: one such theme declares its family property as `inherit`. The base read the keyword as the name of a font, so it made a font token of it and pointed the page's font at it. The page then kept the browser's default serif. Every example and every draft of the kit was drawn in it, and `kit verify` failed the kit (`kitIssue.pageBase`, `kitIssue.fontMissing`), though each of its 302 components matched its original.

## Decision

- A CSS-wide keyword (`inherit`, `initial`, `unset`, `revert`, `revert-layer`) names no font. It is no font token (`familyOf` of `src/kit/domain/base/value-types.ts`).
- When the theme names no family, the page sheet gives the body the system's fonts, `system-ui, -apple-system, "Segoe UI", sans-serif`, as an app that uses such a package sets one (`SYSTEM_FONTS` of `src/kit/domain/base/theme-tokens.ts`). A theme with a family keeps it.
- The originals stand on the same page base (`styles/page.css` is in `source.styles`), so a copy and its original still match. A compile that takes the kit's base from the sheets the package's code wrote in its run writes the base first, then runs the package once more on the page that base gives (`compileKit` of `src/kit/app/compile-kit.ts`). Measured: with the run's page left in the browser's font, the copies on the system's fonts were 11 px narrower than their originals.

## Turned down

- **Keeping the browser's font and leaving the fix to the person** (the advice of `kitIssue.pageBase`). A compiled kit is meant to work with no agent and no hand edits; a draft in the browser's serif looks broken.

## Consequences

- `kit compile` never changes a base a kit already has. A kit made before this change keeps its base until its `tokens.cssVars` is removed, or it is made anew with `kit new`.
- The compile that gives a kit its base from the run takes two runs of the package, once.
- Tests: `test/kit/base/theme-tokens.test.ts` (a theme with no family, one whose family is `inherit` or `unset`, and one with a family beside `inherit`); `test/kit/compile/compile-written.test.ts` (the second run, on the page the base gives).
