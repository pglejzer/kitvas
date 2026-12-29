# Field notes

Read from https://www.granola.ai/, 2026-12-28.

Character: a printed notebook: big slab-serif heads in soft black, full-width olive and near-black bands, an off-white paper window laid over a collage of colour.
Fits: pages for meeting, writing, research and CRM tools, where one document is the thing shown.
Not for: playful consumer apps, dashboards of many charts, screens that must stay dark throughout.

## Tokens

- Ground: page #ffffff; paper #f7f7f2; loud olive-lime #b2c248; dark #292929. White dominates; then one full-bleed olive band and one dark band, hard edges, no transition between them.
- Ink: #292929; quiet #72726e on white and paper; #292929 on olive; #ffffff (quiet at 70%) on dark.
- Accent: deep olive #5b6f00 with white text on the main action only, under 1% of the page; the person's brand colour takes this role when they have one. Olive-lime is a ground, never text on white.
- Type: heads in the slab face "quadrant", stood in by Besley (@fontsource-variable/besley; same bracketed slabs, darker and wider). UI in "melange", stood in by Hanken Grotesk (@fontsource-variable/hanken-grotesk; plainer shapes). Slab 400: largest 108px/0.97, -0.02em (hero size about 84px); section 48px/1.0, -0.015em; window title 36px/1.1; item head 24px/1.05, -0.01em. Sans: lead 22px/1.35; running 16px/1.5, long text 18px/1.75 at 300; control 16px/18px 430, 0.01em; small 12px/1.5, 0.02em. Sentence case, no uppercase.
- Shape: button and chip pill; small tile 8px; window 16px; input panel 24-28px. Lines 1px #dedede; chip outline 1px #dedede. Window shadow `0 20px 25px -5px rgba(0,0,0,.1), 0 8px 10px -6px rgba(0,0,0,.1)`; bar `0 1px 2px rgba(0,0,0,.04), 0 6px 20px rgba(0,0,0,.06)`; halo `0 0 0 6px rgba(71,67,42,.05)`.
- Space: about 120px between sections; band padding about 100px; window padding 32px; list row 64px (80px for a ruled feature row).
- Motion: 0.15s cubic-bezier(.4,0,.2,1) on controls, 0.3s on panels, 0.3s cubic-bezier(.87,0,.13,1) on a few reveals; a typed text with a caret and a small spinning ring while work runs.

## Moves

- **Paper window.** The product is an off-white #f7f7f2 sheet, 16px radius, 1px warm border, three 12px window dots, a slab title, under it pill chips with a 16px icon (date, count), then plain 13px notes with real indented bullets. Much of the sheet stays empty.
- **Colour field behind it.** The window overlaps 3-4 offset square-cornered rectangles bleeding off the right edge: olive with a few thin white scratch lines (inline SVG), near-black with white dots of mixed size (`radial-gradient` layers), a halftone burst (`radial-gradient` dot grid 6px over a `conic-gradient`). The window stands proud of the field by 40-70px.
- **Huge slab head.** Set left, 3-4 short lines at 0.97 line height, a full stop allowed; a quiet 22px sans line, then the pill button 56px high.
- **Hard bands.** Full width, flat: olive holds a slab head at 80-108px in #292929 beside a white 24px-radius panel; dark holds centred slab text and boxes with a 1px white outline, square corners.
- **Head sliced by a band.** A giant word about 140px sits so that the next dark band cuts off its lower third (the band has a higher `z-index`). Only for a decorative word, never for information.
- **Ruled sheet.** Rows ruled by `repeating-linear-gradient(#dedede 0 1px, transparent 1px 80px)`, the lines fading out at one end (`mask-image`), dashed 1px vertical guides at the column edges, a 36px hand-drawn icon per row, the key words of the row in 600.
- **Underline tabs.** Stacked text tabs about 140px wide, each with a 1px grey rule; the current one is ink with a 2px ink rule, others quiet.
- **Stacked drawer.** A white panel with 24px top corners slides over the window's lower part: rows of 46px pale olive tiles (8px radius, line icon) + 20px label, 1px rules between.

## Without these it is not this look

- Slab-serif heads at very large size in soft black.
- Flat olive and near-black full-width bands with hard edges.
- The off-white document window laid over a colour field.

## Never

- A second bright colour as a ground; gradients on controls; bold slab; grey card grids; rounded bands; the olive as small text on white.
- Never take the page's words, logo, collage pictures, hand-drawn marks, photographs, customers, or anyone's brand colour as theirs.
