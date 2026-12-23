# 0155. A logo has the look the person chooses, and starts from rough shapes

Date: 2026-12-17. Status: accepted, changed in part by ADR 0170. Changes `0045-rework-and-craft-draft-kinds.md` (how a craft draft starts) and `0046-project-additions-layer.md` (the kit an addition goes to, the export) in part.

## Context

Craft drew a logo the way it draws an icon: in the look of the project's kit, three finished sketches at once, and an export as a TSX file alone. Three icons made for an app this way were turned down as weak. The sketcher writes coordinates and sees nothing, the rules said what not to copy but not how a mark is built, and nobody saw a shape before it was finished. A logo also outlives the kit and goes to places with no React: a browser tab, a phone, a printed page.

## Decision

- **The look is asked.** For a logo, craft asks whether it follows the kit or has a style and colours of its own, unless the person said so. The answer stands in the brief's `Look`. An icon still follows the kit.
- **Rough shapes first.** For a logo or an icon the sketcher writes ideas in words, then draws the best as rough black shapes in `v<N>/rough/`: 12 for a logo, 6 for an icon. `craft rough` puts them on one picture at 128, 32 and 16 px, the main agent looks at it, and three go on with notes. How a mark is built is in `reference/craft-marks.md`.
- **The kit is asked at the end.** `craft add --kit <id>` puts the final into the kit the person names, or into none.
- **SVG export.** `craft export` also writes an icon as an SVG file with fixed colours, and a logo as two, in colour and in one colour. The browser measures the drawn final, so tokens and React leave no trace. Without a browser the export says that the SVG files are missing.

## Turned down

- **A logo always in the kit's look.** It is the kit's own rule for icons, but a brand is older and wider than one design system.
- **A bigger model in place of rough shapes.** The same model drew marks that were picked once it drew many and someone looked at them.
- **Turning the TSX into SVG by reading its code.** A sketch may compute its shapes and take its colours from tokens; the browser already has the answer.

## Consequences

- A logo costs two starts of the sketcher in place of one, and a few minutes more.
- Without a browser nobody sees the rough shapes, and the SVG files are not written; craft says both.
- The letters of a name are still drawn from scratch. Setting a name in an open-licence typeface needs a reader of font outlines, which kitvas does not have.
