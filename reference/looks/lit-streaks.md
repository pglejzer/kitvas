# Lit streaks

Read from https://www.raycast.com/, 2026-12-28.

Character: red light bars slashing across a black page, over dark glass panels and buttons that look like physical keys.
Fits: pages for launchers, shortcuts and other fast desktop tools, with one claim and a few commands.
Not for: long forms and big tables, calm or institutional products, a light theme.

## Tokens

- Ground: page `#07080a`; panel `linear-gradient(rgba(38,38,38,.96), rgba(30,30,30,.96))`; faint card `rgba(255,255,255,.02)` to `.05`; tile `radial-gradient(75% 75% at 50% 92%, #121212, #0d0d0d)`. One ground; the loud place is the streak field at the top.
- Ink: main `#ffffff`; quiet `#9c9c9d`; `#6a6b6c` only for the second half of a head at 18px and up, never small text; on a light button about `#2f3031`.
- Accent: a hot red, about `#e0213c` to `#ff2a44` in the bars, `#ff6363` in the mark and small labels. Large once, as the streak field (about half of the first screen); elsewhere only a label or a glow. The main button is off-white about `#e6e6e6`, not red. The person's brand colour takes the red's role when they have one.
- Type: Inter (`@fontsource-variable/inter`); mono Geist Mono (`@fontsource-variable/geist-mono`). Largest 64px/64px w600 (by eye), tracking about -0.01em; section 41px/41px w400 or about 28px w500; lead 18px/32px w400; item 16px/26px w500; running 14px/22px w500 +0.2px; small 12px/16px w400; label about 11px mono, uppercase, +0.15em, red.
- Shape: keycaps and tiles 11px (commonest); buttons 8px; chips 4px to 6px; cards 12px to 16px; big frames 20px. Lines 1px `rgba(255,255,255,.08)` or `#1b1c1e`. Key shadow: `0 1.5px .5px 2.5px rgba(0,0,0,.4), 0 0 .5px 1px #000, inset 0 2px 1px 1px rgba(0,0,0,.25), inset 0 1px 1px 1px rgba(255,255,255,.2)`. Light button: `inset 0 1px 0 rgba(255,255,255,.05), 0 0 0 1px rgba(255,255,255,.25), inset 0 -1px 0 rgba(0,0,0,.2)`. Halo: `0 0 20px 5px rgba(215,201,175,.05)`.
- Space: between sections about 180px; inside a card 24px to 32px; app rows 32px to 38px pitch; card gap 32px; frame padding 8px.
- Motion: colour and ground .2s to .3s ease; lifts and keys .4s `cubic-bezier(.23,1,.32,1)`.

## Moves

- **Streak field.** 5 to 7 parallel bars at about 45 degrees, falling to the right, 40px to 110px thick, pointed ends, behind a centred head. Each is a rotated `linear-gradient` strip fading `transparent, #e0213c 30% 70%, transparent`, with a thin dark blue edge `#14224a`; thinner ghost bars outside. Grain: a tiny `radial-gradient` dot pattern or inline SVG `feTurbulence` over the ends.
- **Keycaps.** Controls and keys are squares with the key shadow over a top-lit `linear-gradient(#2a2a2b,#141415)`, radius 11px; the pressed or current one rises 4px and gets a white inner top light. Shortcuts sit beside actions as 18px boxes, radius 4px, 1px `rgba(255,255,255,.2)`.
- **Dock.** A tray (radius 20px, 1px line, padding 8px) holds 52px keycaps 8px apart; a black tooltip names the raised one.
- **Framed window.** The product sits in a double frame: outer 20px radius with line and soft halo, 8px gap, inner black stage; in it a command window: 52px search row, list left, detail right, 44px footer with the action and its keys.
- **Two-tone lead.** White w500 sentence, grey `#6a6b6c` sentence after it, same 18px to 20px, centred or left.
- **Keyboard wall.** Facts are written on keys of a keyboard grid that fades to black around them: 16px bold word, grey line, icon top left.
- **Floating bar.** Navigation is a bar inset from the edges, 76px, radius 16px, `rgba(15,16,17,.8)` with `backdrop-filter: blur(10px)` and an inner top line.
- **Glow cards.** A feature card is one hue lit from above: `radial-gradient(85% 75% at 50% 25%, rgba(4,63,150,.7), rgba(6,18,37,.25))`, same for violet or green.

## Without these it is not this look

- The diagonal red bars with grainy ends.
- Keycaps with inner top highlight and black outer edge.
- The framed dark window with a key-hint footer.

## Never

- Flat solid buttons with no highlight, bars as decoration on every section, red text in running copy, pale grounds, streaks over small text.
- Never take the page's words, logo, the exact arrangement of its bars, photographs, customers, or its red as somebody else's brand.
