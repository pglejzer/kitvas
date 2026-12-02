# Rules for makers: a rework

Read by the `maker` agent beside `compose.md`.

## Rework

These apply when the draft is a rework of an existing page (`kind: 'rework'`). The layout and the order may differ from the original; the content may not.

- R-COMPOSE-39: Keep every protected item. The layout names each one by its exact text; the section that holds it shows that text, label or accessible name at both widths (`ux/protected`). Never drop, rename or merge away a protected item, and never edit `before/protected.json`.
- R-COMPOSE-40: Never drop content. The words, prices, field labels and calls to action of the original stay, in the section the layout gives them. Shorten or reorder, but do not delete. Say in the report what has no place.
- R-COMPOSE-41: The original's problems are the first to fix. When `before/problems.json` lists a rule, do not repeat that problem in the section; the version must fire that rule less often than the original (`ux/before-problems`).
- R-COMPOSE-42: "Nicer" comes from the kit and the guideline book, never from a style of your own. Use the kit's components and tokens as the kit shows them, and add no look the kit does not hold.
