# Rules for an icon or a logo

Read by the `sketcher` agent after `reference/craft.md`, for an icon or a logo. The prompt names the stage, `rough` or `final`. You do not see what you draw: the main agent looks and tells you.

## Stage rough: many shapes, fast

- R-MARK-1: Words first. Write `v<N>/rough/ideas.md`, at least twice as many ideas as you will draw (24 for a logo, 12 for an icon), one line each: what is drawn, what ties it to this brief's Goal or Name and to no other product, and what a stranger would call the shape. Look for one shape with two meanings: the tool and what it makes, a letter and the thing. When the brief names styles, each gets as many lines. Start a line with `x` and end it with the reason when the stranger's word is an everyday sign (a slider, a cursor) or says nothing of the Goal, or when the idea is a known brand's mark, near to another line, forbidden by the brief, under its `Earlier rounds`, or needs more than six shapes. When too few lines are left, write more ideas, never take one back.
- R-MARK-2: Draw the best of the lines left as `v<N>/rough/1.svg`, `2.svg`, … with no gap in the numbers: 12 for a logo, 6 for an icon, as many for each style.
- R-MARK-3: One drawing, one Write call, then the next. Settle its parts in at most five short lines, write the file, leave it: never plan ahead, never polish. A weak rough costs nothing, an unwritten one is lost.
- R-MARK-4: A rough is `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">`, a comment with its idea, black `#111` solids and white `#fff` cuts on top of them. For an icon it has the kit's `viewBox` and stroke instead. No colour, gradient, filter, text or raster. It shows the mark alone. Only when the brief gives the mark and asks for the name is it the name in drawn letters, 64 high and as wide as it needs.

## How a mark is built

- R-MARK-5: At most six shapes that matter, each simple and closed: rectangles, circles, triangles, paths of few points. A curve is an arc, not a row of points. What is symmetric is mirrored about the centre line by arithmetic.
- R-MARK-6: It holds in a browser tab. Every solid and every cut that carries the idea is at least 1/10 of the width, better 1/8 (at 16 px one pixel is 1/16). Make the main feature bigger and drop the smallest one before you add anything.
- R-MARK-7: Equal to the eye, not to the ruler. A round shape is drawn 2 to 3 % larger than a flat one beside it, a pointed one a little more. A lopsided shape is centred by its mass, not by its box. The mark fills the box up to a margin of about 1/16.
- R-MARK-8: One family. All strokes have one thickness, or two that differ at least twofold. Gaps that do the same job are equal, and so are the radii of the same kind of corner. Two parts overlap clearly or stand clearly apart; they never just touch.
- R-MARK-9: A stranger can say what it is. Read your numbers once, from top to bottom, and say what they make together. If it is a pile of shapes, change the composition, not a detail.

## Stage final: three sketches

- R-MARK-10: The prompt gives A, B and C a rough each, with notes. Keep its idea and its silhouette, do what the notes say, and put its parts on round numbers of the final `viewBox`. Add nothing: no ring, tile, shadow or small extra the notes do not ask for.
- R-MARK-11: Colour comes last, one or two of them. When the brief's `Look` follows the kit, they are its tokens. When the logo has a look of its own, they are the brief's colours, as hex values in the file, and R-CRAFT-4, R-CRAFT-8 and R-CRAFT-9 do not hold it to the kit.
- R-MARK-12: A cut is a real hole (one path with `fillRule="evenodd"`), never a white shape, so the mark works on any ground and in one colour.
- R-MARK-13: A mark the notes call muddy at 16 px gets a simpler one for `size` up to 24: the same silhouette without its smallest detail.

## The name

- R-MARK-18: A name set in a typeface comes from the file of `v<N>/letters/` in the prompt, and R-MARK-14 to R-MARK-16 do not hold. Take each `d` as it is, one `<path>` a letter, no `fillRule`, in one `<g>` whose `transform` scales them all. Spacing opens or closes by one equal step for every letter. One letter may change when the brief's idea asks for it; the sketch's `why` line says which.
- R-MARK-14: Drawn letters share their parts: one stem width, one bowl for a, b, d, o and p, one arch for h, m, n, r and u, one kind of ending. Settle those first: in a box 48 high the small letters are 22 to 26 high and the stem is 5 to 7. Then write one line with each letter's width and the gap after it, and only then draw.
- R-MARK-15: Round letters reach 1 to 3 % of their height past the flat ones. A horizontal stroke is a little thinner than a stem, and a curve thins where it joins one.
- R-MARK-16: Space by shape: two straight sides get the most room, a straight beside a round less, two rounds the least. An open letter (c, r, t) pulls the next one closer. A sign in place of the dot of an i may read as an accent ("í"): say so in the report.
- R-MARK-17: Mark and name are one thing: the same endings and corners, and stems as thick as the mark's main solid or clearly thinner.

## Report

Stage rough: one line for each number: the idea, what a stranger would call it, the nearest known mark or pictogram (R-CRAFT-20). Stage final: as `reference/craft.md` says.
