# 0148. State contrast follows the control's own component

Date: 2026-12-08. Status: accepted. Changes in part `0096-state-contrast-of-a-kit-s-own-look.md`.

## Context

ADR 0096 keeps `a11y/state-contrast` at `fix` when the draft passed `className` or `style` to the kit component that holds the control, or to a kit component around it. A draft that gives its page shell a class (a layout, a card, a form) therefore keeps a `fix` for every kit control inside it. A draft on a learned kit of a real app wrapped its whole page in a layout with a class that set only padding and a background. It kept 13 `fix` findings on the kit's own button hover and table header focus, colours the draft never set, and none of them became the one `review` with the kit hint that ADR 0096 meant to give.

## Decision

- The finding stays `fix` only when the draft passed `className` or `style` to the kit component that holds the control (`draftStyled`, `src/checks/domain/rules/a11y-states.ts`). A class on a component around it styles that component, not the control's states.
- Everything else in ADR 0096 stays: `review` with the `checkHint.kitInternal` hint otherwise, and `fix` for a control the draft draws itself.

## Turned down

- **Keeping the component around the control.** A shell with a class is how most pages start, so a draft on a faithful kit keeps a `fix` it cannot fix. ADR 0096 already turned down reading the style sheets, because the compose rules forbid styling a kit component's inner elements from a section; a class around a control is no sign the draft styled it.

## Consequences

- A draft that styles its shell, cards or forms gets one `review` for each kit component whose own hover or focus falls under its minimum, as a draft that styles nothing does.
- A control whose own class sets no colour stays `fix`: the class is the only sign the page's usage records give.
- Tests: "state-contrast is review when the draft styles only a kit component around the control" in `test/checks/rules/a11y.test.ts`, and "failing hovers of kit controls inside a kit component the draft styles are still one review" in `test/checks/rules/a11y-states.test.ts`.
