# Rules for writing a kit: tokens and the page

Read by the `tailor` agent beside `write-kit.md`.

## Tokens and the page

- W6: `json/tokens.json` is DTCG 2025.10, with the groups and value shapes of rules L21 and L22 in `learn-base.md`. Colour is `{ "colorSpace": "srgb", "components": [r, g, b] }` with `hex`; a dimension is `{ "value": 8, "unit": "px" }`.
- W7: Colours: start with the most used ones in `facts.json` (`colours`, by `count`). Name them by role (`color.primary`, `color.ink`, `color.surface`, `color.border`), not by hue. In Figma, use the variables in `variables.json` and keep their words.
- W8: Scales: build `space.*` and `radius.*` from the counts in `spacing` and `radii`. Keep the values the source uses; do not round to a grid it does not have. A source with no radius gets no radius tokens.
- W9: `font.family` names the source's family first and a system fallback last (`["GDS Transport", "Arial", "sans-serif"]`). Sizes, weights and line heights come from `type` and `roles`. Never copy a font file.
- W9a: The page a draft stands on is the kit's file `styles/page.css`, listed in `runtime.styles.files`: the source's own reset of every element (`*`) and its `html` and `body` rules (margin, font, line height, text colour, ground), each value through a token (W12). It holds no class and nothing else. Read it from what the source shows for every page: a code kit's shared style files (W49 of `write-kit-code.md`), a website's page facts, a Figma frame's or an image's ground and body text. Without it a draft gets the browser's own margin and font.
