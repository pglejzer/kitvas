# Drafting table

Read from https://attio.com/, 2026-12-28.

Character: a white drawing sheet ruled into cells by hairlines, where the product's logic is drawn as wired boxes on a dotted board and a side index lights the part you are in.
Fits: pages for tools with a process to show (stages, approvals, automations, pipelines, settlements).
Not for: emotional or playful products, photo-led pages, apps where one huge number must shout.

## Tokens

- Ground: page `#ffffff`, sheet cells `#fafafb`, board (where UI or a diagram lies) `#f3f4f6`, one dark band `#101010`. Cells and boards alternate down a single sheet; the dark band is rare.
- Ink: main `#1c1d1f`, second `#505967`, quiet `#667080` (the page's `#717a88` is just under 4.5 to 1 on the cells). On dark `#fafafb`, quiet `#8f99a8`.
- Accent: blue about `#266df0`: the index marker, the selected node, the one send button, chart series. Under 2% of the page. The page's main action is near-black `#1c1d1f`. The person's brand colour takes the blue role.
- Type: Inter, with Inter Display on heads: `@fontsource-variable/inter` (nothing lost but the display cut; tighten large sizes). Steps: largest 48/52 400 -0.015em; section head 40/44 500 -0.01em; two-tone head 24/27.6 500 -0.01em; item head 16/22 500 -0.01em; running 14/20 500; small 12/16 500; tiny 10/15 500. Weights are 400 and 500 only. Sentence case. Code in `@fontsource-variable/jetbrains-mono`, 12px.
- Shape: tag 6px, control 8px, box and card 12px, pill 999px. Lines 1px `#e4e7ec`. A board card: `box-shadow: 0 0 0 1px rgba(11,13,24,.06), 0 1px 2px rgba(11,13,24,.024), 0 3px 6px rgba(11,13,24,.03), 0 8px 14px rgba(11,13,24,.035), 0 16px 28px rgba(11,13,24,.04)`. Dark button: `inset .2px .2px 2px rgba(255,255,255,.1), 0 1.5px 1.5px rgba(0,0,0,.25)`.
- Space: sections touch, divided by lines; 58px cell padding left (24px in small cells), head cell about 220px tall; board padding 58px; 24px between board cards; table rows 36px.
- Motion: hover and state `0.15s cubic-bezier(0,0,0,1)`; panel and index changes `0.4s cubic-bezier(0.65,0,0.35,1)`; entrances `0.5s cubic-bezier(0,0,0,1)`.

## Moves

- **The ruled sheet.** One column inset 24px, a 1px line on both edges; every part is a cell closed by 1px lines, no gap between cells, no card floating on the page. Draw with `border` on cells.
- **Side index.** A 348px left column, sticky, its own right line: items 18px 500, 38px apart; the current one ink with a 2px blue bar sitting on the outer sheet line, the others very faint (about `#d4d8de` on the page; use `#667080` for contrast).
- **Two-tone paragraph head.** One paragraph, 24/27.6 500, at most 430px wide: first sentence in `#1c1d1f`, the rest in `#717a88`, inline. No separate title and lead.
- **Dotted board.** Under a head, a full-width `#f3f4f6` cell: `background-image: radial-gradient(#d3d7de 1px, transparent 1.5px); background-size: 16px 16px`.
- **Wired nodes.** The signature. White 12px-radius boxes about 216 by 74px: a 24px tinted icon square, a 16px name, a 12px quiet line. Joined by 1px `#c9ced6` inline SVG paths with 14px rounded corners, ending in a small open chevron, with 8px ring ports on box edges. Branches are labelled True or False beside their ports. The active node has a 1px blue border, a blue tab sitting on its top left and a pale green "done" tag at the top right.
- **Real table as picture.** A white window: title row with a small coloured square icon, filter chips with 1px borders, column heads each led by a 14px line icon, rows split horizontally and vertically by 1px, names underlined, scores as pale green 6px tags. A side panel overlaps its right edge.
- **Pair cells.** Below the board, two equal cells split by a line: a 16px ink title, a 14px quiet line, then one small drawn object (a field with a square blue button, or concentric 1px rings with pastel tags on them).
- **Thin stripes.** Behind the hero window: `repeating-linear-gradient(90deg, rgba(255,255,255,.78) 0 1px, transparent 1px 8px)` over pale blue, `#e6ecff` to `#86a0ee`.

## Without these it is not this look

- Nodes joined by rounded wires on a dotted board.
- The hairline-ruled sheet with cells touching.
- The two-tone paragraph head.

## Never

Floating cards on a plain ground, big shadows, weights of 600 and up, coloured section blocks. Never take the page's words, logo, customers, agent names or its blue as another's brand.
