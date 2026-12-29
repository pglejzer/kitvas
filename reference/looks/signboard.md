# Signboard

Read from https://wise.com/, 2026-12-28.

Character: shouting upper-case heads and huge heavy figures in forest black on white and full-bleed lime, every control a pill.
Fits: pages for payments, transfers and comparisons, where one sum or one verdict must be read from across the room.
Not for: dense tables, many-column back offices, long reading, or a brand with no light vivid colour and dark shade to pair.

## Tokens

- Ground: page `#FFFFFF`; soft panel `rgba(22,51,0,0.08)`; loud `#9FE870`; deep `#163300`. Full-width bands alternate white, lime, soft, white; the deep one is an inset block in the page column.
- Ink: main `#0E0F0C`; quiet `#454745`; figures and links `#163300`; on lime `#163300`; on deep `#9FE870` (head) and `#E8EBE6` (text); bad amount `#CF2929`; good `#054D28`.
- Accent: lime `#9FE870` fills the main buttons, the chosen row and one whole band, about a sixth of the page; never lime text on white. The person's brand colour takes this role when they have one, as a pair: a light vivid fill and a very dark shade of the same hue.
- Type: page face is a heavy display face, use `@fontsource-variable/archivo` at weight 900, `font-stretch` about 95% (nearest in mass; lost: the face's sharp cuts and odd joins); running text `@fontsource-variable/inter`. Largest: 88px/0.875, 800, upper case, tracking 0. Display head 58px/0.94, upper. Figure 40 to 48px/1, 800 (display face). Sentence head 44.75px/1.075, Inter 600, -0.03em. Item head 24.5px/1.23, 600, -0.015em. Lead 18px/26, 600. Running 16px/24, 400 or 600, +0.01em. Small 14px/21.7, -0.006em.
- Shape: controls, rows and chips `9999px`; windows about 32px; feature cards 37px; deep block about 32px. Lines 1px `rgba(14,15,12,0.12)`; field edge `inset 0 0 0 1px #868685`. Window shadow `0 10px 32px rgba(0,0,0,0.15), 0 40px 40px rgba(0,0,0,0.04)`; flat elsewhere.
- Space: page column 1252px; between sections about 96px; inside a window 28px; feature cards gap about 28px; between pill rows about 10px.
- Motion: colour and position, 0.35s `cubic-bezier(0.8,0.05,0.2,0.95)`; small hovers 0.1s ease.

## Moves

- **Shouted head.** Display face, upper case, weight 900, `line-height: .875`, 2 to 3 short lines that almost touch. Only one or two heads per screen are shouted; the rest are Inter 600 in sentence case.
- **Figures as headlines.** Amounts in the display face, 40 to 48px, `#163300`, right-aligned against a quiet 14px label and a currency pill on the left; `font-variant-numeric: tabular-nums`.
- **Flood a band.** A whole section gets `background:#9FE870`, centred head, one deep button (`#163300` with lime text) beside an underlined link, and a white window standing in it.
- **Pill rows, winner in lime.** Each option is its own `border-radius:9999px` row, 76 to 84px tall, soft ground, 64px circle at the left, name 18px 600 over a 14px note, amount at the right. The chosen row is lime, full width, amount in the display face; the others stop about 90px short (`width: calc(100% - 90px)`) with amounts in Inter 600.
- **Floating calculator.** One white window, 515px wide, 32px radius, big shadow: two label-and-figure blocks, a 1px rule, then fact lines (48px ringed icon circle, quiet 14px label over 16px 600 value), and a full-width 48px lime pill at the bottom.
- **Arrow track (signature).** A lime bar 130px tall bleeding off the left edge with a fully round right end, holding a 112px `#163300` circle with a lime arrow; after it a row of 112px round tokens running off the right edge.
- **Soft chips.** Secondary facts sit in soft-ground pills (rate, selector); a hint is a pale cyan `#E0F7F7` strip, radius 10px.
- **Deep block.** `#163300`, centred 56px circle icon on `rgba(255,255,255,.1)`, lime shouted head, lime pill plus lime underlined link.

## Without these it is not this look

1. Upper-case display heads and figures at weight 900 with lines set tighter than the letter size.
2. A whole band flooded in the light vivid colour with its very dark shade as ink.
3. Every control and list row a full pill.

## Never

Grey tables, square corners, thin or light figures, lime text on white, shadows on rows. Never take the page's words, logo, flags arrangement, photographs, 3D objects, customers, or its lime as somebody else's brand.
