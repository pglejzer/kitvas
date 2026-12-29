# Instrument

Read from https://flighty.com/, 2026-12-28.

Character: a flight instrument panel where each thing reads at a glance: a huge coloured time, the old one struck through beside it, a chip for where to go, and a route line with nodes, on near-black.
Fits: pages for tools where time and state matter (travel, deliveries, bookings, monitoring).
Not for: long reading, dense editable tables, settings-heavy admin with nothing live to report.

## Tokens

- Ground: page `#ffffff`, soft panel `#fafafa`, loud ground `#05010d` (violet-black). Dark cards sit on it in faint tints `#0d0a14`, `#010a1a`, `#0a0e0c`, border `rgba(255,255,255,.08)`. Grounds change in whole bands, white to near-black and back.
- Ink: on light `rgba(0,0,0,.8)`, quiet `rgba(0,0,0,.6)`; on dark `#ffffff`, quiet `rgba(255,255,255,.6)`.
- Accent: about `#f5bd00` yellow with black text, only for the current segment and the "go here" chip, well under 2% of the page. The person's brand colour takes this role. State colours are separate, by eye: fine `#22d17a` on dark and `#0b7a47` on light, late `#ff5147` on dark and `#c4241b` on light, forecast `#ff8a1f` to `#b45cff`.
- Type: system UI (SF on the device); stand-in `@fontsource-variable/inter` with `font-variant-numeric: tabular-nums` (SF's number shapes are lost). Largest 56/56 700 -0.005em; section head 32/35 600; card figure 24/22 700 -0.02em; item head 16/24 600; running 15/22.5 400 and 16/24 500; small 13/16, 400 or 600. Sentence case; only tiny unit words are caps ("38 MINUTES", about 9px 600).
- Shape: chip about 6px, control 999px, small box 12px, card 16px, large card 20px. Lines 1px. Light card shadow: `0 0 0 1px rgba(0,0,0,.04), 0 1px 1px .5px rgba(0,0,0,.02), 0 3px 3px 1.5px rgba(0,0,0,.02), 0 6px 6px -3px rgba(0,0,0,.02), 0 12px 12px -6px rgba(0,0,0,.02), 0 24px 24px -12px rgba(0,0,0,.02)`. Dark cards have no shadow, only the border.
- Space: about 160px between sections, 32px between cards, 40px card padding, 12px between rows, 16px inside a row.
- Motion: the switcher's yellow fill follows the stage in view; no durations measured, add no other motion.

## Moves

- **The big state time.** The key value is about 34px 700 in the state colour; the superseded value sits beside it at 12px, quiet, `line-through`. Under it one 12px line: state word in the same colour, a dot, "Departs in 1h 15m".
- **Countdown column.** A list row opens with a fixed column of about 64px: the time left at 22px 700, its unit under it in tiny caps. Then three lines: 11px quiet code and state, 13px 600 title, 11px pair of values each led by a 9px coloured dot with a mark.
- **Route line.** Stages hang on a vertical 3px `rgba(255,255,255,.3)` line: passed stops 8px filled dots, coming ones 16px rings with a 2px border, the current position a 20px inline SVG glyph on the line. Each leg is a 15px 600 name, a 13px quiet fact and a right-aligned state.
- **Outcome strip.** A forecast is a stack of 6 thin tracks (10px, `rgba(255,255,255,.07)`), each labelled left in 12px; the filled part is as long as its share, coloured green, green, yellow, orange, red, red. A glowing teal bar above gives the average.
- **Where-to chip.** A short code ("F4") on a yellow 6px chip, 13px 700 black with a small icon, its 10px caption under it, at the row's right edge.
- **The lit fact.** The one problem lifts out of its card: a wider black box, 16px radius, sticking about 40px past both sides, `box-shadow: 0 0 0 2px #c58cff, 0 0 18px 4px rgba(150,90,255,.55)`, holding one line at 20px 600 in gradient text (`background-clip: text`, orange to pink) with a sparkle.
- **Lead-in caption.** A card's copy is one paragraph, 16/24: first sentence white 600, the rest at 60%.
- **Floating switcher.** A black pill (999px, 4px padding, 13px 600 items with icons) pinned at the bottom centre, the current item filled yellow. The top bar likewise detaches into a centred translucent pill with `backdrop-filter: blur(20px)`.

## Without these it is not this look

- Huge state-coloured numbers with the old value struck through.
- The route line with filled dots, rings and a moving glyph.
- Near-black cards with yellow only on chips and the current segment.

## Never

Grey table rows, colour without a word, large yellow areas, glow on two boxes. Never take the page's words, logo, phone photographs, hands, maps, airline marks, or its yellow as another's brand.
