# Black glass

Read from https://linear.app/, 2026-12-28.

Character: an almost black page ruled into cells by faint hairlines, where small app windows sink into the dark.
Fits: pages for work tools with many short items (issues, payments, orders, reviews) and for keyboard-heavy desktop apps.
Not for: daylight or outdoor use, long reading, older audiences (13px quiet text), warm consumer brands.

## Tokens

- Ground: one ground, `#08090a`, for the whole page; panel `#0f1011`; raised `#131415` and `#1a1a1b`; hover and pressed `rgba(255,255,255,.08)`. Loud ground: a white `#ffffff` block beside a pale blue `#e6eeff` one, at most once a page.
- Ink: main `#f7f8f8`; body `#d0d6e0`; quiet `#8a8f98`; `#62666d` for decoration only; on white blocks `#08090a`.
- Accent: there is nearly none. The main action is off-white `#e6e6e6` with `#08090a` text. Small colour sits only on state marks and switches: violet-blue about `#5e6ad2`, teal, amber, green, each 12px to 16px. The person's brand colour takes the switch, checkbox and selected-mark role when they have one.
- Type: Inter Variable (`@fontsource-variable/inter`, the same family); mono for tiny section labels: Berkeley Mono, use `@fontsource-variable/geist-mono` (nearest even mono; loses its squarer cuts). Largest 72px/72px w510 -0.02em; view head 44px/44px w590 -0.01em; section 32px/36px w400 -0.022em or 32px/40px w590 -0.005em; lead 18px/28px w400; item 15px/24px w510 -0.011em; running 15px/24px w400; small 13px/16px w400 -0.01em; label 12px mono, uppercase, quiet.
- Shape: buttons and chips 9999px; rows and menus 6px; fields and cards 8px; windows about 12px; big cells about 6px. Lines 1px `rgba(255,255,255,.08)`. Window shadow `inset 0 0 0 1px rgba(255,255,255,.03), inset 0 1px 0 rgba(255,255,255,.04), 0 0 0 1px rgba(0,0,0,.6), 0 4px 4px rgba(0,0,0,.1)`; menu `0 0 0 1px rgba(255,255,255,.14), 0 .5px 1px 1px rgba(0,0,0,.3)`.
- Space: between sections about 190px; head to grid 80px; cell padding 32px; app rows 26px to 28px pitch, document rows 36px; page side padding 72px.
- Motion: hovers .1s ease; colour and ground .15s to .16s `cubic-bezier(.25,.46,.45,.94)`; panels .2s `cubic-bezier(.165,.84,.44,1)`.

## Moves

- **Two-tone head.** Two sentences at one size (32px w590), the first `#f7f8f8`, the second `#8a8f98`, each on its own line, left, 80px above its grid.
- **Ruled cells.** Content sits in one outlined rectangle split by 1px vertical lines into 2 or 3 cells, equal or about 2:1, no gap and no fill. Picture above, caption at the bottom: bold name and grey sentence in one paragraph, a 36px outlined circle with an arrow at the right.
- **Sinking window.** Product UI is a window cut by the cell and dissolving into the ground: `mask-image: linear-gradient(to bottom, #000 45%, transparent)`, or an overlay `linear-gradient(-4deg,#08090a 37%,transparent 70%)`; often faded at the right too.
- **Stacked edges.** Above the main window two thin outlines peek out 8px apart, each narrower (`::before` and `::after` with a top border and 12px radius).
- **Window inside window.** Sidebar (rail 48px, list 240px) on the darkest tone, the content sheet inset 8px with its own line and radius; a floating composer overlaps its lower right corner.
- **Pill row.** Views are 30px outlined pills, 13px w510; the selected one filled `rgba(255,255,255,.08)`. Status, priority and owner are a 14px icon plus a word in one line under the title.
- **Corner light.** A hover or a raised card gets `radial-gradient(300px at 0 0, rgba(255,255,255,.03), transparent)`.
- **Wired steps.** A sequence is outlined boxes (icon and word) joined by 1px arrows and an elbow line with 8px rounded corners running under them.

## Without these it is not this look

- `#08090a` with 1px 8% white lines doing all the dividing.
- Windows that fade to nothing at the bottom or side.
- Two-tone heads in white and grey.
- Off-white pill as the only loud control.

## Never

- Coloured primary buttons, filled coloured cards, heavy drop shadows for depth, lines brighter than 14%, w700, centred heads.
- Never take the page's words, logo, illustrations, photographs, quotes, customers, or its violet as somebody else's brand.
