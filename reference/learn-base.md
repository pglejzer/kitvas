# Rules for learners: the kit's base

Read by the `learner` agent beside `learn.md`. Each rule has an id; reports cite it.

## Contents

- Tokens (L21 to L24c)
- css-var-map.json (L25 to L27)
- Providers and theme (L28 to L31a, L31h)
- Themes (L31b to L31g, L31i)

## Tokens

- L21: `json/tokens.json` is DTCG 2025.10. Group names: `color`, `space`, `radius`, `font`, `fontSize`, `fontWeight`, `lineHeight`, `duration`, `shadow`, `easing`, `strokeWidth`. Put `$type` on the group. The types are `color`, `dimension`, `duration`, `fontFamily`, `fontWeight`, `number`, `shadow` and `cubicBezier`; a stroke width is a `dimension`. `breakpoints` in kit.json lists every breakpoint the system names, in px, up to six.
- L22: A colour is `{ "colorSpace": "srgb", "components": [r, g, b] }` with channels from 0 to 1, optional `alpha`, optional `hex` (`#rrggbb`). A dimension is `{ "value": 8, "unit": "px" }` (`px` or `rem`). A font family is a string or an array of strings. A weight is an integer. A shadow is a layer `{ "color", "offsetX", "offsetY", "blur", "spread" }` with dimensions and an optional `"inset": true`, or a list of layers. An easing is `[x1, y1, x2, y2]`, x1 and x2 from 0 to 1. An alias is `"{color.ink}"`.
- L23: Write only values you read in the theme or token files. Colours in `oklch`, `hsl` or `color-mix` are not sRGB: put a first guess, run `kit verify`, then copy the hex it reports in `actual` into `components` and `hex`.
- L24: Token names are short and stable (`color.primary`, `space.md`, `radius.lg`). Keep the design system's own words.
- L24a: Read tokens as widely as components. From the theme and palette files write: the brand colours with their shades; the neutral scale (a `grey` or `gray` scale, `neutral-*`); every ground the system has (page, surface or paper, a subtle or tinted ground); the text colours (primary, secondary, disabled); the border or divider colour; the state colours (hover, selected, focus, disabled) where the theme defines them.
- L24b: A system that spaces by a unit and a factor (a `spacing(n)` function of its theme) gets the unit and its steps as tokens, named by the factor, with a letter first and `-` for the point (`space.x0-5`, `space.x1`, `space.x1-5`, `space.x2`): 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8 and 10 times the unit. A system with a named scale gets that scale. One spacing token is never enough to build a page.
- L24c: Before you report, check the kit against what a page needs: at least two grounds that differ, a border colour, a muted text colour, four or more spacing steps, and the font sizes of every text variant the components use. What the system truly lacks goes in the report in one line (not in `gaps`), so the person knows the pages will be flat and why.

## css-var-map.json

- L25: Use it when the system has CSS variables. Set `tokens.cssVars` in kit.json to `{ "prefix": "kit", "map": "json/css-var-map.json" }`.
- L26: The file maps a token path with dots to the native variable: `{ "color.primary": "--acme-color-accent", "space.sm": "--acme-space-2" }`. Every key must be a token in `tokens.json`. Every variable must exist in the system's CSS.
- L27: A token with no CSS variable stays out of the map. `kit verify` compares each mapped variable with its token in the browser.

## Providers and theme

- L28: A system that needs a root provider (`ThemeProvider`, `AcmeProvider`) gets it in `runtime.providers`: `{ "import": { "from": "<package>", "name": "<Name>" }, "props": {}, "bindings": {} }`.
- L29: `props` holds fixed string props. `bindings` holds props whose value is an export of a module: `{ "theme": { "from": "src/theme", "name": "theme" } }`.
- L30: Use the project's own theme when it has one: point `bindings` at the smallest module that exports it. A theme module that imports routers or stores is the wrong one: look for another, or use the library's default theme and say so in the report.
- L31: Style files the system needs globally go to `runtime.styles.imports` (`@acme/ui/styles.css`, or a project path such as `"src/ds/tokens.css"`), and so does the base or reset sheet the system's getting-started imports. The app wrapper or baseline component it puts around an app, the one that sets the page's font, colour and margin, goes to `runtime.providers`: `kit verify` names a kit whose page keeps the browser's margin or font. Never add a style file you did not see imported or documented.
- L31a: An unscoped package (no `@scope/`) that a provider, a binding or `runtime.styles.imports` comes from goes into `runtime.packages` with its installed version (`react-day-picker`). Otherwise kitvas reads the name as a project path.
- L31h: A font the app loads at run time and hands on through a variable (a framework's font loader that hands it on as `--font-sans`, put on `<body>` by a class) has no value in kitvas, so a font stack that starts with that variable falls to the browser's serif. Write `styles/fonts.css` in the kit folder with each such variable on `:root`, set to the font's family name and the generic families the system falls back to (`--font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;`; a local font file by its family name, `"Cal Sans"` for `CalSans-SemiBold.woff2`), and list it in `runtime.styles.files`. It is the one style file you write, and it never holds an `@font-face`: kitvas copies no fonts, so the font shows only where it is installed, and your report says so in one line.

## Themes

A design system's own themes are the kit's themes: official, with no mark. The shape of `tokens.themes` is in `reference/kit.schema.json`; the rules here say what to put in it.

- L31b: When the system has more than one theme (a light and a dark scheme, a Tailwind dark variant, the project's own variables behind a selector), write `tokens.themes` in `kit.json`: `default` is the id of the theme the base token file holds, `list` has one entry for each theme with an `id` and a `label`. The default theme has no `file`. Name a theme as the system does (`light`, `dark`). One scheme is not a list of themes: leave `themes` out.
- L31c: Every other theme gets its own token file, `json/tokens.<id>.json`, named in the entry's `file`. It holds only the tokens whose values differ from the default theme, at the same paths and with the same types (L21, L22). A path the base file lacks is a kit issue. Write only values you read in the system's own scheme (L23); never a value you made up or derived by inversion.
- L31d: When the system's own components take their colours from the system's theme and not from `--kit-*`, the theme entry needs `attributes`: what the system itself needs to switch its components. Names are `class` or `data-…`; kitvas puts them on `<body>` while that theme shows. They go on `<body>`, never on `<html>`, where the system's provider writes its own scheme attribute when it mounts. A system whose components follow `--kit-*` needs no `attributes`.
- L31e: A system whose dark scheme exists only for a theme it builds in a variables mode with both schemes has no dark to switch to with its default theme and no provider. So: use the project's own theme module when it already has both schemes behind a selector (L30); otherwise write one small module, `<kit folder>/theme.ts`, with only the call the system's docs give for that (L31f) and no colour of its own, and name it in `runtime.providers` with the system's theme provider, the prop that pins the root to the default theme when the provider has one, and the module as a binding: `"bindings": { "theme": { "from": ".kitvas/kits/<id>/theme.ts", "name": "theme" } }`. The pin keeps the person's system preference from switching it. The theme entry then names the attribute that turns the scheme on: `"attributes": { "<attribute>": "dark" }`.
- L31f: Look up how the scheme switches in the package's documentation (the Context7 tools) and in its installed source, never from memory. When no selector-based switch exists but the system switches by a prop of its root provider, follow L31i. When neither exists, do not write `theme.ts` and do not learn the theme; say so in the report (L38).
- L31g: Project variables behind a selector (`[data-theme="dark"] { --surface: … }`) are a theme: its `attributes` is that selector's attribute, its token file the values the selector sets for variables you mapped (L26).
- L31i: A system whose scheme is a configuration of its root provider and nothing else (ADR 0106): write `<kit folder>/theme.ts` with one export for each theme other than the default, each only the system's own configuration and no colour of its own (`export const dark = { … the system's own dark configuration … };`). Put the provider in `runtime.providers` with no prop for the default theme, and give it `themes`: `{ "dark": { "bindings": { "theme": { "from": ".kitvas/kits/<id>/theme.ts", "name": "dark" } } } }`. A scheme that is a plain value of a provider's prop goes there as `props`: `{ "dark": { "props": { "<prop>": "dark" } } }`. Only the kit's own themes other than the default may be named there. The theme entry has no `attributes`; its token file (L31c) holds the values the system's own scheme gives the kit's tokens, read from the system, never made up.
