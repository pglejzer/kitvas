# Stone ledger

Read from https://ramp.com/, 2026-12-28.

Character: warm stone greys, everything in one regular-weight grotesk, a single acid yellow on the action, small exact white product cards floating on big dusty-textured blocks.
Fits: pages for finance, invoicing, expenses and operations tools: amounts, approvals and states.
Not for: playful or editorial products, long reading, apps that need several strong colours.

## Tokens

- Ground: page #ffffff; soft card #f9f8f5; control grey #f4f2ef; stone line #d7d4ce; dark stone #54524d; black bar #1a1919; dusty blocks terracotta about #8a4a40, sand about #c4a58c, blue-grey about #9aa4ab. White sections carry one big dusty or dark block each, then soft cards under it.
- Ink: #0c0a08; quiet rgba(12,10,8,.6) (about #6e6a68); on dark blocks #ffffff, quiet rgba(255,255,255,.6) for large text only.
- Accent: acid yellow about #e4f222 with ink text, on the main action only, under 1% of the page; the person's brand colour takes this role when they have one. The second solid is black #1a1919 with white text.
- Type: the page's grotesk Lausanne, stood in by Inter (@fontsource-variable/inter; taller x-height, less Swiss cut in R and t). Mono IBM Plex Mono, stood in by Geist Mono (@fontsource-variable/geist-mono). Weight 400 for everything, heads and figures included. Largest about 56px/1.05, -0.01em; big head 48px/1.04; section 40px/1.05; card head 28px/1.14; item head 24px/1.17; running 16px/1.38; small 14px/1.43 and 13px/1.45; eyebrow mono 12px/1.5, 0.05em, uppercase, quiet.
- Shape: control 6px; product card 8px, large 12px; chip and status pill full; big blocks and section cards square (0). Line 1px #d7d4ce. Card on a block: `0 18px 43px rgba(0,0,0,.1)`; the hero-most one: `15px 25px 61px rgba(0,0,0,.16), 61px 92px 111px rgba(0,0,0,.08)`.
- Space: about 190px between sections; 24px between blocks and cards; block padding 48px; card padding 24-32px; rows 12px apart.
- Motion: 0.18s ease on controls, 0.3s cubic-bezier(.4,0,.2,1) on panels, 0.4s ease-in-out on card changes; a ticker of counters that scrolls and digits that roll.

## Moves

- **Dusty block.** A square-cornered block about 1310x550px that looks like a lit, worn surface, all CSS: base `linear-gradient(105deg,#c9b7a5,#9aa4ab 60%)`, a warm `radial-gradient` light at the left edge, a diagonal lattice of two `repeating-linear-gradient(±45deg, rgba(255,255,255,.14) 0 1px, transparent 1px 44px)`, SVG `feTurbulence` grain at 15%. Terracotta variant: thin curved white lines. Dark stone variant: #54524d with a sparse 3px dot grid (`radial-gradient`, 32px cells, masked to the edges).
- **One card, one fact.** On the block floats a white card about 480x104px: a 48px round mark, name 22px quiet over a state line 18px, the amount 26px at the right. Under it, centred, a white status pill with a small icon of dots.
- **Text on the block.** Head 28px top left at 48px padding, running text right under it with no gap, names inside it underlined.
- **Soft cards under.** A 3-column (or 2) row of #f9f8f5 squares: a cropped white piece of UI on top (small table, list or chart, its own title 16px under a 10px quiet label), a 24px head and quiet 16px text below.
- **Mono eyebrow head.** Eyebrow, then a 40px head of two lines ending in a full stop, then 16px quiet text; a short quote or note sits at the far right of the same row.
- **Counter strip.** A 40px white strip: mono 12px uppercase labels, each figure in its own pale box (4px radius), 1px dividers between pairs.
- **Hairline cells.** Equal cells ruled 1px #d7d4ce with no gap, one item centred in each.
- **Field with its button inside.** A 410x50px #f4f2ef box with 1px line, 8px radius, placeholder left, the yellow button inset 3px at the right.

## Without these it is not this look

- White product cards floating on dusty, grained, square-cornered colour blocks.
- One acid yellow action among warm stone greys.
- One grotesk at weight 400 at every size, with mono uppercase eyebrows.

## Never

- Bold heads or figures; yellow as a ground or as text; rounded big blocks; cool blue-grey neutrals on the page; stock photographs as the blocks; a grey table as lead.
- Never take the page's words, logo, figures, photographs, customers or their marks, or anyone's brand colour as theirs.
