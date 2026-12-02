# 0114. A theme's attributes go on the root and the body

Date: 2026-12-02. Status: accepted. Changes ADR 0083 in part (where a theme's `attributes` go). Plan 40.

## Context

ADR 0083 puts a theme's `attributes` (`class` or `data-…`, what a design system needs to switch its own components) on `<body>`, never on `<html>`, because a provider writes its own scheme attribute on `<html>` when it mounts and would override them.

A system that declares its theme-dependent variables on the root breaks this. It resolves a reference there, such as a palette colour set to another variable, with the root's values. The body then inherits the resolved light value, so the switch on `<body>` changes only the plain tokens. Seen in a learned kit's dark theme: its ghost and outline buttons kept their light colours on the dark ground. Nothing in `kit verify` drew another theme, so nothing reported it.

## Decision

- **The frame puts a theme's attributes on `<html>` and on `<body>`** while that theme shows, and takes them off both when another theme shows. A class is added and removed one by one, so the classes others put on either element stay. `data-state` and `data-opt-*` stay on `<html>`, untouched.
- **A provider that writes its own scheme attribute on `<html>` at mount** still leaves the body's, which is what ADR 0083 relied on.
- **The catalog page uses the same switch** for a theme its address names (`opt-theme=<id>`), so `kit verify` `tokens` compares every theme's token file in that theme.
- **Rule L31d** says the attributes reach the root and the body. The learner names no element.

## Turned down

- **A per-theme field naming the element** (`html` or `body`): one more thing the learner must read out of each system and can get wrong, for a case both elements serve.
- **`<html>` alone:** the provider's overwrite that ADR 0083 avoided.
- **A learner rule to add the system's own scoping class to the body:** it knows one system's selectors. The rules name no library.

## Consequences

- A theme rule that compounds when it matches twice is applied on both elements, such as a relative font size or a filter on a theme class. No learned kit has one; a kit that needs one is a new decision.
- `client/frame/page/theme-body.ts` becomes `theme-attributes.ts` (`createThemeSwitch`).
