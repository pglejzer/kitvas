# Soft light

Read from https://copilot.money/, 2026-12-28.

Character: pale sky light and pastel washes, navy ink, white rounded cards that float on a blue-tinted shadow, one glossy blue pill.
Fits: pages for personal finance, assistants, health and habit apps.
Not for: heavy data entry, long tables, outdoor or low-quality screens where pale washes vanish.

## Tokens

- Ground: page `#FFFFFF`; hero light `#DCEAFD` (about) fading to white; quiet panel `linear-gradient(157deg, rgba(139,149,172,.06), rgba(139,149,172,.1))`; washes (below). One wash per large panel, white page between.
- Ink: main `#143352`; quiet `rgba(20,51,82,0.7)`; on blue `#FFFFFF` over `#0462C4` (about) or darker. The page also uses 0.5 ink and `#8B95AC`: decoration only.
- Accent: blue `#4A7BE6` on the main action, links and the app header, under a tenth of the page. Button: `linear-gradient(180deg,#4D8DF0,#3B6CEB)` (about). The person's brand colour takes this role when they have one, and tints the shadows and the hero light.
- Type: the page's face is a geometric grotesque; use `@fontsource-variable/onest` (nearest round, open shapes and in-between weights; lost: the face's squarer cuts). Largest about 60px/1.1, 600, -0.01em. Section head 48px/55, 600, -0.5px. Sub head 24px/30, 500. Lead 19.2px/25, 430. Running 16px/22, 430. Label 13px/18, 500, +0.5px, sometimes upper case. Tiny 11px/15.
- Shape: controls and chips `999px`; small tiles 16px; cards 24px; panels 32px; sheets 40px. No borders: a 0.5px ring in the shadow. Card `0 0 0 .5px rgba(20,51,82,.05), 0 1px 2px rgba(20,51,82,.05), 0 4px 12px rgba(20,51,82,.06)`. Hero card `0 0 0 .5px rgba(67,124,239,.12), 0 1px 3px rgba(67,124,239,.07), 0 4px 12px rgba(67,124,239,.04), 0 24px 80px rgba(67,124,239,.05)`.
- Space: panel padding about 90px; between panels 40px; between sections about 120px; inside a card 18 to 24px; between rows 12 to 16px.
- Motion: 0.16s to 0.3s `cubic-bezier(0.25,1,0.5,1)` on controls; 0.9s same curve and 1.6s `cubic-bezier(0.16,1,0.3,1)` for entrances.

## Moves

- **Washes.** A 32px-radius panel filled at about 155deg: sky to lilac to cream `#DEF2FF, #F0EEFA 35%, #F9EEF2 55%, #FBF2E6`; sky to mint `#E7F4FF, #CCF4F4`; sky to violet `#E1F4FF, #F2E3FD`. Mirror the angle (205deg) on the next one.
- **Header under a card (signature).** A saturated blue block (`linear-gradient(#0462C4, #5B9BE0 60%, transparent)`, about) with a white centred title and pill tabs; the white 24px lead card sits half on it.
- **Pace line.** In the lead card: centred figure 18 to 24px 600, "out of N" in 11px quiet under it, then an SVG line: dashed grey diagonal for the plan, a 3px actual line green `#22C55E` turning orange then red, a dot and a small red flag label where it goes over.
- **Raised currency sign.** `$` or a unit at 0.65em, lifted to cap height.
- **Ring tokens.** A white 24px tile with a 62px circle: 4px arc (`conic-gradient` with a mask, or SVG), a glyph inside, under it "183 left" or "110 over" in 16px; red full ring when over, green part ring when fine.
- **Floating suggestion.** A white 24px card overlapping the window's edge: 48px tinted rounded square at left, 16px 500 line, quiet 14px line.
- **Speech pair.** The person's line: blue bubble, right; the app's reply: `rgba(255,255,255,.7)` bubble, left and lower; radius 18px.
- **Pill label above a head.** 13px quiet on white-0.7, above a two-line 48px head ending in a full stop.
- **Glass edge on the button.** Add `inset 0 1px 1px rgba(255,255,255,.9)` faintly, `0 0 0 1px rgba(67,124,239,.3)`, `0 3px 10px rgba(65,171,255,.16)`.

## Without these it is not this look

1. Blue light: the header or hero glow with a white card floating on it.
2. Pastel diagonal washes on 32px panels.
3. Tinted layered shadows instead of borders, with navy, never black, ink.

## Never

Black text or grey shadows, 1px borders, square corners, a flat grey canvas, several saturated blocks. Never take the page's words, logo and arrow mark, emoji set, photographs, bank logos, customers, or its exact blue as somebody else's brand.
