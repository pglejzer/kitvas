# 0182. A kept page with nothing of the component is final

Date: 2026-12-24. Status: accepted. Changes ADR 0160 in part: beside a `failed` answer, one of a page that shows nothing of the example's component is final too. Builds on ADRs 0158 and 0180. Plan 71.

## Context

The trial of `kit compile` draws each example on a kept (warm) page first, and draws every answer but a `failed` one again on a fresh page (ADR 0160). A React component in a wrong place mostly throws, so its answer is final at once. A Vue component mostly does not: Vue warns, or draws a comment, and the page is shown with no error and nothing on it. Of about 4450 tries in a compile of PrimeVue, most were of four components that draw nothing in Vue either (`ConfirmDialog`, `ConfirmPopup`, `DynamicDialog`, `ScrollTop`), and each was drawn twice.

## Decision

- **A shown page with nothing of the component on it is final,** in a draw of some examples (`lacks` of `src/checks/app/draw/draw-examples.ts`): no error, no failed request, no mark or class of the component, no element, text or change that React made of it, and its name nowhere in the page's text.
- **The first draw, of every example, is left as it was:** each of its answers but `failed` comes from a fresh page, which also reads the theme (ADR 0181).

ADR 0160 kept only `failed` because a warm page that shows could look clean where a fresh one does not. An answer with nothing of the component never counts as one that drew it, clean or not, so that reason does not reach it.

## Turned down

- **Fewer tries for a component that never drew.** The try that shows a part may be the last one, and no component is given up for speed.
- **Every shown answer of a warm page final.** It is what ADR 0160 turned down: a warning a library writes once per page would be missed.

## Consequences

- Measured on three Vue packages, one compile each before and after, on the same machine:

| Package | Before | After |
|---|---|---|
| PrimeVue | 454 s | 265 s |
| Element Plus | 202 s | 211 s |
| Vuetify | 344 s | 397 s, with the test suites running beside it |

- The rounds had the same tries before and after, but for the last ones, which another change of the same day widened. No component was lost.
- A package whose parts mostly draw or throw gains nothing: Element Plus has under 300 tries.
