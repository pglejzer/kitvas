# 0164. A project may propose a theme its design system lacks, as a list of colour swaps

Date: 2026-12-21. Status: accepted. Changes ADR 0083 and ADR 0046 in part: the additions layer may hold colour swaps of the kit's own styles, and a project may add a theme to a kit that has none. Plan 56.

## Context

A person asks for a page "in light and dark". Their design system has one colour scheme, written into its components' styles. A theme of the project changes only `--kit-*` values, so the system's own Button would stay light on a dark ground, and kitvas refused. The person was left with nothing, although "what would our system look like in dark?" is the question to answer before anyone touches the library.

## Decision

- **The file.** `.kitvas/additions/<kit>/colors.<theme>.json` holds `swaps`: a colour, its role (`ground`, `text`, `line`, `shadow`, or the name of the system's own variable), a new value, and optionally `at`, one class the swap is limited to. A swap with `at` wins over one without. `tokens.<theme>.json` still makes the theme; the colours file makes it a proposal.
- **The build.** Where kitvas joins the kit's CSS for a page, each swapped colour becomes a variable with the old colour as its fallback: `background: #fff` becomes `background: var(--kit-swap-ground-ffffff, #fff)`. The token sheet sets the variables under the theme's attribute. The order and weight of the system's rules do not change. A project without the file builds the same CSS as before.
- **The list.** `kit colors <id>` lists every colour of the kit's styles with role, count and the components it reaches. With `--theme` it opens every example in that theme and names the swaps that match nothing, what stayed in the old colour, the images, and text of low contrast, per component.
- **Claude proposes, the person says yes.** Values come from the system's own palette, are shown by role, old and new, and nothing is written before the yes.
- **The mark and the hand-off.** The Options row says the theme is designed in this project and is not part of the design system. The code brief lists each variable, its value per theme and its selectors: work to do in the design system's own project, a note for its team in another.
- **Limits.** Text from the file reaches a style sheet only after it was read as a colour, a class or a variable name. The design system and the kit's files are never written to.

## Turned down

- **A sheet of overrides per component, written by an agent.** Hundreds of rules tied to class names, and a rule that repeats a selector later in the sheet beats rules it should not beat.
- **The same sheet, made by kitvas.** No agent, but the same trouble with the order of rules.
- **A dark theme by a formula** (inverted lightness). Claude proposes, the person decides.

## Consequences

- A colour a component sets from JavaScript, or draws in an image, is listed and not changed.
- A kit's build is kept under a new key when the file changes.
- A theme the kit has itself takes no such file: that is an issue of the kit.
