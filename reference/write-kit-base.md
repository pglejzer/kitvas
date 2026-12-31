# Rules for writing a kit: tokens and the page

Read by the `tailor` agent beside `write-kit.md`.

## Tokens and the page

- W6: `json/tokens.json` is DTCG 2025.10, with the groups and value shapes of rules L21 and L22 in `learn-base.md`.
- W7: Colours: start with the most used ones in `facts.json` (`colours`, by `count`). Name them by role (`color.primary`, `color.ink`, `color.surface`, `color.border`), not by hue. In Figma, use the variables in `variables.json` and keep their words.
- W8: Scales: build `space.*` and `radius.*` from the counts in `spacing` and `radii`. Keep the values the source uses; do not round to a grid it does not have. A source with no radius gets no radius tokens.
- W8a: Motion: build `duration.*` and `easing.*` from `motion` in `facts.json`, one step for each duration the source uses. A source without motion gets none.
- W8b: Widths of a website kit: `breakpoints` in kit.json and the width at which each part takes its phone form come from `source/web/widths.json`, never from habit. Its `changes` say what is shown, hidden or moved at each width; `source/web/widths/<width>.png` and the picture one pixel under it show it. With no such file, take `breakpoints` of `facts.json`.
- W9: `font.family` names the source's family first and a system fallback last (`["GDS Transport", "Arial", "sans-serif"]`). Sizes, weights and line heights come from `type` and `roles`. Never copy a font file. When the project has the typeface as an installed package (Glob `node_modules/@fontsource*/`), add the package with its installed version to `runtime.packages`, and the sheet of each weight the tokens use to `runtime.styles.imports` (`@fontsource/inter/400.css`). An `@import` in `styles/page.css` loads nothing.
- W9a: The page a draft stands on is the kit's file `styles/page.css`, listed in `runtime.styles.files`: the source's own reset of every element (`*`) and its `html` and `body` rules (margin, font, line height, text colour, ground), each value through a token (W12), and nothing else. A source whose framework brings its own reset holds no reset here, only the `html` and `body` rules inside `@layer base`, so the framework's utilities win. Read it from the source's shared style files (W49 of `write-kit-code.md`), a website's page facts, a Figma frame's or an image's ground and body text. Without it a draft gets the browser's own margin and font.
