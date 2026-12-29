# Hot cards

Read from https://monzo.com/, 2026-12-28.

Character: big solid coral squares with little white app cards stacked on them, very round mint panels, navy pills, amounts with small pence.
Fits: pages for consumer money, budgets, savings goals, subscriptions: things that split into a few named objects.
Not for: hundreds of rows, expert dashboards, sober legal or medical screens.

## Tokens

- Ground: page `#FFFFFF`; soft panel mint `#F2F8F3`; loud coral `#FF4F40`; dark navy `#112231`. White and mint share the page about half each, as large rounded panels on white, not edge-to-edge stripes.
- Ink: main `#091723`; quiet `rgba(9,23,35,0.6)` on white (0.65 on mint); on navy `#FFFFFF`; on coral `#091723` for text under 24px, white only for bold 24px and up.
- Accent: coral fills whole tiles and the payment card, about one tile in two, never a button or running text. Buttons are navy. The person's brand colour takes coral's role when they have one.
- Type: the page's own rounded grotesque, text and display cuts; use `@fontsource-variable/hanken-grotesk` (nearest open round bowls; lost: the wider, chunkier display cut). Largest: 48.8px/1.2, 800. Section head 39px/1.2, 800. Sub head 31px/1.2, 700. Item head 25px/1.2, 700. Lead 20px/28, 400, quiet. Running 16px/22.4, 400 or 600. Small 12.8px/17.9. Tracking normal, sentence case only.
- Shape: buttons and segmented switch `128px`; tiles and cards 32px; big panels 64px; inner white UI cards 16px; badges 4px or full. Outline button 2px `#091723`. Shadow `0 1px 1px rgba(0,0,0,0.1)`; a UI card on coral about `0 8px 20px rgba(0,0,0,0.12)`.
- Space: page margin 64px; between sections about 120px; inside a panel 64px; inside a card 24 to 32px; between tiles 24px.
- Motion: 0.2s ease on controls; 0.3s to 0.4s `cubic-bezier(0.22,0,0.12,1)` for slides; 0.6s for larger moves.

## Moves

- **Hot tile.** A square, radius 32px, flat coral (bottom may warm to `#FF5E38`, about), holding 2 white UI cards. Caption is outside, below: 25px 700 head and a 16px quiet line.
- **Stacked cards.** On the tile the front card is about 88% wide; the next is about 80% wide, `margin-top:-8px`, behind it, so it peeks out tucked under.
- **Money with small change.** Amount 24 to 48px, 400 to 600; currency sign and decimals at 0.7em on the same baseline: `<span>2 431<small>,00 zł</small></span>`. Incoming is green (`#007A3D` for text) with a plus.
- **Activity row.** 40px rounded-square icon (radius 25%), name 16px over a 12.8px quiet day, amount 20 to 24px at the right, 1px rule between rows; a highlighted row gets a pale green ground `#E3F8E8` (about) and a hanging pale-blue note indented under it.
- **Goal line.** Under the name, a 3px track with a green `#12C75A` (about) fill showing progress; a chevron after the amount.
- **The payment card (signature).** A coral rectangle, `aspect-ratio:1.586`, radius 16px, brand mark top right, a small chip drawn as a 46x34px rounded grid at the left; the activity list sits in a white card right below it.
- **Price card.** Mint card, radius 32px: a small object top left, an outlined 36px arrow circle top right, 25px name with the figure in a white 4px-radius tag at the right, then quiet text and 12.8px terms.
- **Giant mint panel.** `#F2F8F3`, radius 64px, centred 39px head, an outline pill beside a navy pill, tiles inside.
- **Segmented switch.** Mint pill track, the active segment a white pill with the `0 1px 1px` shadow.

## Without these it is not this look

1. Large flat coral blocks carrying small white UI cards.
2. Radius 32 to 64px on panels against navy full pills.
3. Heavy 700 to 800 sentence-case heads and amounts with smaller decimals.

## Never

Coral buttons, small white text on coral, sharp corners, hairline-bordered grey cards, upper-case heads, gradient text. Never take the page's words, logo, photographs, pictograms, awards, customers, or its exact coral as somebody else's brand.
