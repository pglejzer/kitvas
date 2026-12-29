# Rules against the generic look

Read by every agent that writes a draft, a component, an icon or a logo. "Slop" is the templated look that generated screens share.

Everything stays inside the kit: its components and `--kit-*` tokens. No rule here lets you invent a palette, a font or a brand look. If the brief asks for something the kit cannot express, say so in your report and use the nearest thing the kit has.

What the brief's Idea, the original of a rework or the person's reference names is meant, so build it well: rules 5 to 8, 11, 14 to 16 and 20 bind what you add on your own. Only those three give leave, never your report. A look file your prompt names (`looks/<id>.md`) gives leave for what it names, there and in that amount, never from 3, 4, 9 and 24 to 31; the rest of the page keeps every rule.

## A generated draft (screen, page, section)

- R-SLOP-1: Never open with a centred headline, a restating subline, one button and three identical icon cards. Build the sections the brief's content needs; give the most important item the most room; use the product's real name and task.
- R-SLOP-2: Never put a capsule badge ("New", "Beta"), a small label or a number (01, 02) above a heading, fill a heading with a gradient, or set one word of it apart by colour or italics. Write the heading in the kit's text token.
- R-SLOP-3: Never invent proof: no made-up quotes, company logos, "trusted by 10,000 teams", user counts, uptime or ratings. Use only what the brief gives. If a slot needs a filler, use the kit's placeholder component and say so.
- R-SLOP-4: Never write lorem ipsum, "Item 1", or marketing filler ("Unlock the power of", "Supercharge", "Seamlessly"). Write short realistic text with the brief's own nouns and numbers. A button says verb plus object: "Add section", not "Get started".
- R-SLOP-5: Align text left on the kit's layout grid. Never centre running text, and never centre every section by default. One short block (a figure with its label, a closing call) may be centred.
- R-SLOP-6: Never lay out tiles of equal weight, each with an icon, a bold word and one line. Give the item that matters most the most room, and each item what proves it: a real view, a figure, a row of its data. Uneven cards that each hold real content are fine; an even grid is for items that are truly equal.
- R-SLOP-7: Never open a data screen with a row of figures by default: the lead opens it (the figure, the list or the trend a person came for). Never show a number nobody acts on, or a small chart inside each figure. A section of figures may be large when the Idea names it, never larger than the lead; every other number is body-sized.
- R-SLOP-8: Never add a decorative blob, orb, mesh, particle, glossy 3D shape, glow, paper or grain texture, ruled stripes with nothing under them, or a drawn scene of simple shapes. A picture shows the product, the subject or the original's own art; say in your report where it comes from.
- R-SLOP-9: Never use emoji as icons, bullets or labels. Use an icon from the kit's icon list, or plain text.
- R-SLOP-10: Never put an icon before every label. Use an icon only where the glyph is the standard one for a tool or a state.

## Colour and surfaces

- R-SLOP-11: Purple, indigo or violet may be the accent when chosen on purpose (the kit's, the brand's, the person's), never as an untouched default. One accent only: main action, selected item, links. A status colour (fix, review, good) only says a state, never decorates. One gradient may be a deliberate moment: two kit tokens, low contrast, on one large surface (head band, hero, feature tile, main button), text on it 4.5 to 1 in every theme. Never a gradient on text, headings, tables, charts or forms, on every card, stacked, or the stock purple-to-blue. Else use flat surface and text tokens; make hierarchy with a ground of its own for what leads (a soft, raised or inverse surface of the kit), then size, weight and the grey steps.
- R-SLOP-13: Never add a coloured shadow, `backdrop-filter` or a frosted panel. Use the kit's shadow token, in a neutral tone, only on what floats (a menu, a popover, a dialog).
- R-SLOP-14: Never put a coloured stripe on the edge of every card, or a coloured background behind each item's icon. Keep those surfaces neutral. One short accent line in one place is fine.
- R-SLOP-15: Never nest a bordered card inside a bordered card (a frame around a picture alone and a control's own frame are no card). Keep one container level and group inside it with space, a divider token or a heading. A box gets one separation device: a fill step, a border token, or a shadow (floating only), never all three.
- R-SLOP-16: Never put a divider line between every row and section. Use space and a fill step first; use a hairline token where grouping is otherwise unclear.
- R-SLOP-17: Never use one huge radius on everything. Use the kit's radius tokens by role: control, container, overlay.
- R-SLOP-18: Never leave mid-grey text on a grey surface. Use the kit's text tokens that keep 4.5 to 1 on their surface, in both themes. De-emphasise with size and position before colour.
- R-SLOP-32: Never arrive at a look every model arrives at, whatever the subject: cream or paper with a thin or high-contrast serif and pastels or clay; a black screen lit by one neon colour; thin newspaper lines with an italic serif and small typewriter labels; flat loud colour with huge heavy capitals; beige or pale washes with white cards on soft shadows. Only the kit, the original or the person gives leave.

## Type, spacing and motion

- R-SLOP-19: Use the font the kit declares and no other.
- R-SLOP-20: Use at most four sizes and two weights in one section, from the kit's scale. Never write uppercase or letter-spaced labels; write sentence case. Never set labels, dates or numbers in a typewriter face for a technical look (it is for code), or a heading of your own above weight 700. A kit component's own type style stays as the kit draws it. Keep headings at the kit's small and medium steps inside tools, dialogs and empty states; the lead takes the step the layout gives it.
- R-SLOP-21: Use the kit's spacing tokens only, the same gap for the same relation.
- R-SLOP-22: Motion is the kit's. A kit component that moves stays as the kit made it, used where the brief or the layout asks for it. Of your own, animate only what the person just changed or opened: the kit's motion tokens, opacity and transform only, inside `prefers-reduced-motion`, no bounce, no scale from zero. Nothing moves on an action repeated many times a day (a box ticked in a list, a shortcut); a transition names its properties, never `all`. The stage of a showpiece has its own rules (`showpiece.md`).
- R-SLOP-23: Never switch a theme with a transition across the page, and never loop an animation of your own outside a showpiece's stage.

## Copy and states

- R-SLOP-24: Write an error as problem, cause and next step: "We could not save version 4. The file is locked. Close it and try again." Never write "Something went wrong" or "Oops".
- R-SLOP-25: Write an empty state as one line that says what is missing and one action to add it. No illustration, no joke, no mascot.
- R-SLOP-26: Never use a toast for something that shows its result in place. Show the result where it happens; keep a failure visible until read.
- R-SLOP-27: Write one short sentence, or a label. Never join clauses with long lead-ins or use the three-part rhythm ("fast, simple, powerful"). Say a fact once. No chain of facts joined by middle dots, no arrow after a button's label, no dot before a label that has no state.

## Icons and logos (the sketcher)

- R-SLOP-28: Never draw an icon or a logo as a gradient blob, a sparkle, a magic wand or a generic "AI" glyph. Draw it on the kit's grid, stroke, caps and radius, from a real metaphor for the subject.
- R-SLOP-29: Make the three sketches differ in idea (a shape, a metaphor, a structure), never in colour or stroke width alone. All three use the kit's own colours and stroke.
- R-SLOP-30: Never mix stroke and filled styles, or two stroke widths, in one set. Keep to the kit's.

## Claude's own mark

- R-SLOP-31: Never add a sparkle, an "AI" badge, an assistant avatar or an assistant name to a draft's UI. Name an action by what it does ("Propose variants", "Apply").

## Check before you report

- The competitor test: swap in another company's name. If the draft still works, it is generic. Where the words fit anyone, rewrite them with the brief's own content. Where the composition does (the same blocks would hold any subject), change it toward the Idea's Lead and Form in the files you own, and name in your report what the layout keeps you from changing.
- Search your files for `gradient`, `blur`, `glow`, `lorem`, `uppercase`, `text-align: center`, `10,000`, "trusted by", emoji, and any hex colour or raw size. Each hit is a failure, except what the Idea, the original or the reference names, the one gradient R-SLOP-11 allows and the short centred block of R-SLOP-5. A hex colour, a raw size, `lorem` and an emoji always are.
- Count the hues, the sizes and the weights on one screen against rules 11 and 20.
- Read the styles: every text and its ground are tokens meant for each other, in both themes.
