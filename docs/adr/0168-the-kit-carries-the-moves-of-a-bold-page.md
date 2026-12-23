# 0168. The built-in kit carries the moves of a bold page, and a draft holds both themes

Date: 2026-12-21. Status: accepted. Builds on ADR 0090 and 0167. Plan 60.

## Context

The built-in kit was correct and bland. The owner's site kitvas.com is made of the same tokens and was not, because its moves lived in the site: a large two-tone headline, thin lines in place of boxes, one large woven chart, large figures, one dark band on a light page. A page made on the kit had none of them, so compose and rework gave pages without a clear lead. They also gave pages with no dark theme, because nobody asked for one.

## Decision

- **The moves are in the kit.** `Band` is a section of a page on one ground (`panel`, `canvas` or `dark`), its content in a column between two thin lines, with a line between bands. `Grid` takes `lines`, so cells are split by lines. `Figures` shows two to four 48 px numbers. `Heading` takes `lead`, a two-tone headline. `LineChart` has the size `hero`, the one large chart from edge to edge, and the tone `ribbon`, the four swatch colours. The kit has 79 components, was 77.
- **The inverted scope holds the tones and the swatches,** so charts and labels read on a dark Band of a light page.
- **One exception to "no gradient the studio lacks": the ribbon.**
- **Compose and rework.** The Lead of the first screen is at least about 2.5 times the running text, or a drawn stage covers most of the page. The check's `ui/heading-scale` on the first screen means the composition is wrong. Lines come before boxes: a card is for a thing that can be picked, opened or moved.
- **A draft holds both themes.** When a kit has a light and a dark theme, the option `theme` of a draft holds both, the kit's default first, with no question.

## Turned down

- **Dark as the built-in kit's default theme.** The studio and kitvas.com start dark. The owner wants pages to start light, with dark always there.
- **Asking about a dark theme each time.** Nobody asked for one, so pages came without it.
- **Ready-made page templates, or a second "marketing" kit for the bolder look.** The two looks would drift apart, and an app screen needs the moves as much as a landing page.

## Consequences

- A draft on this kit changes at its next build: softer edges and white fields (ADR 0167). A label is 2 px wider in the dark themes, since the thin edge is always there.
