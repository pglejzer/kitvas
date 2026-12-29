# Ribbon

Read from https://stripe.com/billing, 2026-12-28.

Character: a silky diagonal ribbon of violet, magenta and orange pouring behind crisp white product sheets, with light-weight navy type and a ruled column.
Fits: pages for money products (billing, invoicing, payouts, plans) with one lead sum or choice to stage: white sheets on colour make it an object.
Not for: dense all-day tools, dark-room monitoring, brands that must stay monochrome, screens where every block wants attention.

## Tokens

- Ground: page `#ffffff`, alternate band `#f8fafd`, deeper step `#e5edf5`; the loud ground is the ribbon or a gradient slab of `#533afd`, `#f72df3`, `#ff6118`, `#ff9744`. White and `#f8fafd` alternate by section.
- Ink: main `#061b31`, quiet `#50617a`, second quiet `#64748d`. On the loud ground text sits on white sheets; bare text there is avoided.
- Accent: `#533afd` for the main button, links, selected item, chart bars and one top bar on the chosen card; with the ribbon about a fifth of the first screen, under 5% elsewhere. The person's brand colour takes this role and leads the ribbon's gradient.
- Type: Söhne; stand-in `@fontsource-variable/hanken-grotesk` (nearest open grotesque that goes light; Söhne's flat terminals and figures are lost). Weight 300 for nearly everything, 400 for names and buttons. Steps: largest 48/52 300 -0.02em; section head 32/35.2 300 -0.02em; lesser head 26/29 300 -0.01em; item head 22/24 300 -0.01em; running 16/22.4 300; small 14/19.6 and 12/16.8 300. Sentence case.
- Shape: tag 2px, control 4px, card 6px, window 8px, soft button and chip 999px. Lines 1px `#e5edf5`. Lifted sheet: `0 15px 40px -2px rgba(0,55,112,.1), 0 5px 20px -2px rgba(0,59,137,.04)`; window: `0 30px 60px -10px rgba(50,50,93,.25), 0 30px 60px -50px rgba(0,0,0,.1)`; small: `0 5px 14px rgba(0,55,112,.08), 0 2px 8px rgba(0,59,137,.05)`.
- Space: about 100px above and below a section, 24px inside a card, 16px between cards, 12px between tiles, 28px between list rows.
- Motion: `0.3s cubic-bezier(0.25,1,0.5,1)` for hover and state; `0.8s cubic-bezier(0.165,0.84,0.44,1)` for entrances; the ribbon drifts slowly (from the home page), stopped under reduced motion with a pause control.

## Moves

- **The ribbon.** The signature. A large shape rising from bottom left to top right, behind the head and the product, clipped by the column. Draw it: an SVG path or `clip-path` wave filled with `linear-gradient(20deg, #ff9744, #ff6118 25%, #f72df3 55%, #533afd)`, over it `repeating-linear-gradient` 1px white streaks at about .12 opacity along the slope, one blurred inner fold for depth. `aria-hidden`.
- **Ruled column.** 1264px at 1440, a 1px line on both sides the whole page down; figure and feature cells split by the same line.
- **Two-tone head.** One paragraph at head size: first sentence `#061b31`, the rest `#50617a`, 300.
- **Product on the colour.** A white window or sheet, 8px radius, window shadow, laid over the ribbon and cut by the section's bottom; a translucent frame 6px wide around it lets the colour through.
- **Invoice sheet on a slab.** A solid orange or violet block with a white sheet inset about 80px from its sides: the sum at 20 to 32px, "Due" date 12px quiet under it, then label and value pairs in a 48px label column, a tiny pill "download" at the top right.
- **Floating confirmation.** A small white card overlapping the corner of a form: a 16px accent disc with a check, a 14px line, a 12px quiet sentence.
- **Split feature card.** 6px card, 1px border: text half white (22px head, 16px copy, accent button at the bottom), picture half `#f8fafd` with a cropped piece of UI bleeding off the bottom.
- **Figures row.** Ruled columns, each a 48px 300 number and a 14px quiet line.
- **Folding rows.** 62px rows split by dashed lines: bordered icon square, 20px title, pale accent square with plus or minus.

## Without these it is not this look

- The streaked violet to orange ribbon behind white sheets.
- Light 300 weight navy type with two-tone heads.
- Sheets lifted by the wide blue-tinted shadow.

## Never

Bold 700 heads, grey flat tables on grey, large radius on cards, gradient on text, colour under bare running text, more than one ribbon on a screen. Never take the page's words, logos, customers, pictures or `#533afd` as another's brand.
