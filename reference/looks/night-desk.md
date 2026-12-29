# Night desk

Read from https://mercury.com/, 2026-12-28.

Character: a blue-grey night where money sits in quiet rows with tiny raised decimals, which turns into warm paper further down.
Fits: pages for banking, invoicing, payroll and treasury, with one big sum or claim and short lists.
Not for: dense tables with many columns, playful or consumer apps, anything that needs colour coding.

## Tokens

- Ground: night `#171721`; night panel `#1e1e2a`; card on the panel `#272735`; paper about `#f6f5f1`; paper tile about `#edece6`; cool white about `#fbfcfd`. In scroll order: night, paper, cool white. Never stripes.
- Ink: on night `#ededf3`, quiet `#c3c3cc`; on paper about `#2b2b30`, quiet about `#66655c`; on the accent `#ffffff`.
- Accent: `#5266eb`, a periwinkle blue, only on the main action, the on state of a switch and a small status dot: under 1% of the page. The person's brand colour takes this role when they have one.
- Type: Arcadia and Arcadia Display; use `@fontsource-variable/hanken-grotesk` (soft grotesque with the in-between weights; the separate display drawing is lost). Largest 120px/108px w500, tracking 0; view head 42px/48px w480 +0.01em; section 28px/34px w480 +0.015em; lead 21px/28px w360; item 18px/24px w480; running 16px/22px w400; small 12px/17px w400 +0.02em. No uppercase.
- Shape: fields and small boxes radius 4px (the commonest); cards 12px; media 8px; buttons, pills and the top action fully round; large sheets 32px to 40px. Lines 1px: night `rgba(175,178,206,.2)`, paper about `#d6d4cc`. Shadow almost none: `0 0 6px rgba(86,86,118,.1)`; a floating white card `0 1px 3px rgba(0,0,0,.1), 0 1px 2px -1px rgba(0,0,0,.1)`.
- Space: sections about 130px; inside a card 24px; list rows 44px pitch; grid gap 32px; head to content 32px.
- Motion: hovers .15s `cubic-bezier(.4,0,.2,1)`; reveals and panels .3s `cubic-bezier(0,0,.2,1)`; large moves .5s to .7s. Ambient loops in pictures carry a round pause button.

## Moves

- **Raised decimals.** Amounts are w400 16px, tabular, right-aligned; the separator and two decimals sit as a 10px to 11px superscript in quiet ink (`font-size:.68em; vertical-align:top`), currency sign at full size.
- **Night to paper.** The page starts on `#171721`, edge to edge; lower down the whole ground, top bar included, becomes warm paper with dark ink, then cool white. Change the ground of whole stretches, never box a light card in the night.
- **Nested night card.** A panel `#1e1e2a` radius 12px bleeds off the right edge and fades out; inside it, inset 36px, a card `#272735` with a 1px line. Its footer is split by a line: dot, one sentence, a "View" link with chevron. Fade with `mask-image: linear-gradient(to right, #000 85%, transparent)`.
- **Ruled tab list.** Items stack between 1px lines, w480 16px quiet. The open one has a full-ink line on top, ink text, its description under it and a 6px dot hung 16px left of the text column.
- **Quiet heads.** A section head is two short lines at 24px to 28px w480, left, under a 1px line across the 846px column. Only the first screen is huge and centred (120px, leading 0.9).
- **Field with the button inside.** A pill 340px by 40px, ground about `#31333f` with a 1px line, holds the input and a solid accent pill flush right inset 3px; a second pill in the same quiet fill stands beside it.
- **Round row marks.** Each row leads with a 28px circle mark in outline; the overflow row is a filled 28px circle reading "+4".
- **Mist.** The one decoration: soft rings and spheres in slate `#3a3b4a` and pale blue about `#d4e2e9`, drawn with `radial-gradient` rings and thin 1px circles with 4px dots on them.

## Without these it is not this look

- Raised small decimals on every amount.
- The blue-grey night `#171721`, not black, giving way to warm paper.
- Unshouted type: w360 to w480, heads in two short lines.
- Full-round buttons against 4px fields.

## Never

- Pure black, pure grey panels, bold w700 heads, green and red fills for states, a second accent, heavy shadows.
- Never take the page's words, logo, ring-knot mark, illustrations, photographs, quotes, customer logos, or its periwinkle as somebody else's brand.
