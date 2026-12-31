# Cut paper

Read from https://www.craft.do/, 2026-12-28.

Character: warm off-white paper with big sheets of one flat pastel laid on it, torn edges, a black serif for heads.
Fits: pages for notes, planning, personal finance and small-business tools, with a few groups that can each own a colour.
Not for: dense tables, many-column data, monitoring, anything where colour must mean only a state.

## Tokens

- Ground: page warm paper about #fcf9f6; card #ffffff; loud sheets periwinkle #b8caf5, green #9bd8a9, butter #fde99b, peach #ffdbc5, sky gradient #9ed4ef to #d1eef9. One sheet per group, never two of a colour in a row, plain paper between.
- Ink: main #030302; quiet rgba(3,3,2,.65) on paper and white, rgba(3,3,2,.75) on a sheet. A sheet always carries black ink.
- Accent: near-black #030302 pill for the one main action, under 1% of the page; the person's brand colour takes this role when they have one (label 4.5 to 1). The pastels are grounds, never text.
- Type: heads in the page's serif, stood in by Newsreader (@fontsource-variable/newsreader, italic too; thinner and sharper than the original). UI in its plain sans, stood in by Instrument Sans (@fontsource-variable/instrument-sans; slightly narrower). Serif 400: largest 66px/1.0, -0.03em; section 54px/1.1, -0.02em; panel head 36px/1.22, -0.03em; item head 24px/1.2, -0.03em. Sans: running 16px/1.4, -0.02em; small 14px/1.5; label 13px 500 uppercase, about 0.04em; control 16px 500. Sentence case elsewhere.
- Shape: control pill; chip 4px; card 14px; inner block 24px; sheet 32px. No card borders; a 1px rgba(3,3,2,.1) rule under a card title. Shadow on sheets and large cards: `0 50px 40px rgba(0,0,0,.02), 0 20px 40px rgba(0,0,0,.05), 0 3px 10px rgba(0,0,0,.08)`.
- Space: about 200px between sheets; sheet padding about 72px; 20px between cards; card padding 24px; rows 8px.
- Motion: colour and shadow 0.15-0.2s cubic-bezier(.4,0,.2,1); larger shifts 0.5s cubic-bezier(0,0,.2,1).

## Moves

- **One-colour sheet.** A whole group sits on one flat pastel, 32px radius, about 1080px wide on a 1440px screen, with faint grain: an inline SVG `feTurbulence` (baseFrequency .9) overlay at 8% opacity.
- **Torn edge.** A collage of overlapping paper scraps in the head. Each scrap is a div with an irregular `clip-path: polygon()`, points every 2-5% of the width, depth varying 4-18px, never a regular zigzag: `polygon(0 14px,4% 6px,7% 11px,12% 2px,15% 9px,21% 7px,24% 16px,30% 5px,33% 8px, ... 100% 10px,100% 100%,0 100%)`. Under it put a white copy, 8px higher, with a different jitter: the fibre rim. For a curved tear use an inline SVG path of short uneven `L` segments.
- **Stationery scraps.** Ruled paper: `repeating-linear-gradient(-6deg, transparent 0 31px, rgba(70,110,50,.45) 31px 32px)` on butter. A perforated strip: a row of 26x34px notches masked out of a near-white band. One black scrap about #222.
- **Serif head over sans body.** The head is two short serif lines, centred on paper or left in a sheet, with one word in italic when it needs stress. Small uppercase sans label 16px above it.
- **Sheet split.** Inside a sheet: a left column about 220px (label, serif head, quiet paragraph, button), then a right 2-column grid of nearly white cards (#fffdf8 to rgba(255,255,255,.9)), 14px radius.
- **Framed document card.** A product item is a small page with a thick 4px border in its own colour over a pale tint of it, bold 14px title, thin rule, then content.
- **Hand-drawn icons.** 32-40px, 1.8px black stroke, slightly uneven inline SVG, beside a card title or over a 14px 500 label.
- **Floating pill bar.** Navigation is a pill about 920x52px, white at 80-90% with a backdrop blur of about 12px and a soft shadow, holding the black action at its right.

## Without these it is not this look

- Whole groups on one flat pastel sheet, on warm paper.
- The black serif head over small sans.
- A torn edge with its white fibre rim.

## Never

- Grey panels, outlined cards, thin grey dividers as the structure; bold serif; white text on a pastel; straight or evenly zigzagged "torn" edges; more than one tear zone per screen.
- Never take the page's words, logo, illustrations, clouds, photographs, customers or app icons, or anyone's brand colour as theirs.
