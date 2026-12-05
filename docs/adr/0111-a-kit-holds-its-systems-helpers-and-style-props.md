# 0111. A kit holds its system's helpers and style props

Date: 2026-12-01. Status: accepted. Plan 39.

## Context

A kit held only components. Learning design systems in kitvas-lab showed that a system is more than its components, and each of these went to `gaps` or to a workaround:

- what its components need in use: a function, a hook, an imperative API, a builder of a component's value, a date library, a part of another library the system is used with;
- props that every component takes for styling;
- a prop that names some values and also takes any other value of its kind;
- a list as a prop's value;
- a component that takes two polymorphic props;
- shadows and easing curves;
- more than four breakpoints.

A draft then could not show what the system shows. The checks also reported valid code as wrong: a size the system accepts, or a spacing prop it takes on every component.

## Decision

- **Helpers go through `@kit`.** `helpers` in kit.json names each helper with its import, kind and description. The generated entry re-exports it, and a draft or an example imports it from `@kit` by its name. R-COMPOSE-4 keeps its one import path, and `ds/foreign-import` stays as it is. A helper's name is never a component's name.
- **The style props are said once.** `styleProps` holds the names every component takes for styling. A component that takes them lists `'styleProps'` in `styling`, and one that renders no element does not.
- **An open enum** (`open: true`) lists the values the system names and accepts any other value of its kind. The checks do not call another value a bad value, and the editor offers the values with Custom….
- **The rest are shapes of the schema:**
  - an `array` prop type;
  - `polymorphic.child` beside `polymorphic.prop`;
  - the DTCG `shadow` and `cubicBezier` token types;
  - up to six breakpoints;
  - the gap reason `part`;
  - an escaped character in a CSS variable name of the map.
- **The learner's rules say each shape universally,** naming no library.

## Turned down

- **Drafts importing other packages directly** (a date library, a chart library, the system's own functions): every draft would need a list of allowed packages, and the one import path of R-COMPOSE-4 would split in two.
- **A `union` type with suggested values** for an open enum: the editor and the checks would read one shape as two different things.
- **Style props listed in each component's `styling`:** this was the state before, and it repeated the same 45 names in every component.

## Consequences

- A kit learned before this decision keeps working. It gains the new shapes only when it is learned again or extended.
- `kit verify` types the examples that name helpers or icons, and names a kit whose page keeps the browser's body margin or font (`kitIssue.pageBase`).
