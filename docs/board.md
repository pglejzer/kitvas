# The board

What you can do on the board around the page in the studio editor. For the rest of the editor, see [The studio editor](editor.md).

In Edit, the canvas around the width cards is a board. Try a component there before it goes into the page, keep an element aside for a while, or lay Claude's variants of an element side by side. The page stays as it is until you put something into it.

## Things

Everything on the board is a thing.

- A thing is real code: one element with what it holds, in `src/tsx/board/<Name>.tsx` and `src/scss/board/<name>.scss` of the version. Where it lies is kept apart, in the version's `board/things.json`, so moving a thing builds nothing.
- Each thing is drawn by the version's own build, in a frame of its own as wide as the card it was taken at. A thing taken from the 390 px card shows the page's phone styles.
- The label above a thing carries its name. Drag the label to move the thing. Click it to select the thing, with Shift, Ctrl or Cmd to add it to the selection. A thing is edited like any element of the page: its props, styles, text and structure. Layers lists the things under Board, after the sections.
- `Ctrl+D` (`Cmd+D`) puts a copy beside each selected thing, and `Delete` removes them.
- A version holds at most 30 things. They go into the next versions where you left them. When the page is shown at another width, a thing beside it keeps its distance from the page's edge.
- The board shows in Edit only. Preview hides it, and it is not there while two versions, or a rework and its original, are compared, nor in a craft draft.
- Things are never checked, handed off to code or sent to Figma: those read the page only.
- A thing whose file has an error keeps what it showed, and its label says "This cannot be drawn. Its file has an error."

## Try a component

Drag a component or an icon from the Insert palette and let go on the empty board. It becomes a thing of its own, in a box that hugs it, drawn at the width of the card you edit in. Until its frame draws it, the component's picture from the palette stands in its place. A section of another draft does not go onto the board.

## Take an element out

Drag any element of a card across the card's edge. Over the board the element goes with the pointer and snaps as a moved thing does; let go, and it leaves the page and becomes a thing, named after its component or its tag (`Button1`) and as wide as it was in the card.

- What it reads comes with it: its imports, the constants and values of its component, and the props it uses.
- A row of a list made from data leaves its list: its entry goes out of the array and comes along as the thing's data. Any other part of a row comes out as a copy with that row's data, and the list stays as it was.
- Several selected elements come out as a thing each, laid out as they stood.
- Hold `Alt` to take a copy: the page stays as it is. You can press or let go of `Alt` while you drag.
- Over another card, the drag goes on in that card: let go where its line shows, and the element moves there (with `Alt`, a copy goes there).
- `Esc` ends the drag, nothing changes, and the selection stays.

A part of a table (a row, a cell, a caption) or of a drawing (anything inside an `svg`) draws only inside its parent, so it is refused with a note: carry out the whole table or the whole drawing. Any other part that cannot draw without its parent comes back at once, as if you pressed undo, with the note "This part draws only inside its parent: carry out the parent.": its thing's render fails, or it had a size in the card and draws nothing in its thing. It comes back only while taking it out is still your last step. Anything else the editor cannot carry is refused with the reason, and nothing is written.

Taking an element out is one undo step, and undo gives every file back as it was.

## Put it back

A thing taken out of the page keeps where it stood.

- Press Put back on its label: the element goes back to its place, with the spaces and line breaks it left with, and the thing leaves the board when the element was all it held. A row goes back into its list, as data. An element that stood between two pieces of text (or `{…}`) has no place Put back can name, so its thing has no Put back: drag it into the page instead.
- When that place is gone, Put back is off and says "Its place is gone. Drag it into the page."
- Or drag the element inside the thing into a card: it goes in where the card's line shows, and the thing leaves the board when that element was all it held. An element that left a list is offered the places of that list, and let go on one of them it is put back there, as Put back does.
- The same drag let go over the board moves the thing, as its label does.
- Or drag the thing by its label over a card: the card shows where it would go, and let go there, everything the thing holds goes into the page in its order and the thing leaves the board. `Alt` puts a copy in and keeps the thing, and `Esc` puts the thing back where it lay. With several things selected, the label only moves them on the board.

Each of these is one undo step, and undo gives every file back.

## Claude's variants on the board

When Claude has answered a request about an element, the variant pill on the canvas offers "Lay out on the board". Each variant then becomes a thing: a copy of the element with that variant's changes, in a row to the right of the cards, at the element's height. Laying them out is one undo step.

- The label of such a thing says "Claude · <label>" and offers Use, Discard and "Compare with the element".
- Use writes that variant into the element in the page and takes every thing of that answer off the board, as one undo step. The action bar offers Use too while the thing is selected. Use is off when the element changed since Claude answered: "The element changed since Claude's answer. Ask again."
- Discard takes the thing off the board.
- "Compare with the element" lays the thing over the element in the card you edit in, as an overlay with an opacity slider. Swipe cuts it with a line you drag across instead. `Esc` or Side by side puts it back. Nothing is written.
- Once you edit a variant thing yourself, it is a thing like any other, and its label no longer offers Use.
- An element whose code uses values of its section cannot lie on the board: the editor says so, and its variants stay in the pill.

## Moving around

- Drag the empty board to move around it; `Space` and a drag, the middle button and the wheel do the same. The board has no edge: there is always room past the cards and the things.
- Fit (`Shift+1`) fits the cards; the things may lie outside the view.
- The zoom pill's menu keeps saved views: Save view keeps the place and the zoom under a name, and each saved view can be renamed or deleted there. Back, at the start of the zoom pill or `Alt+←`, returns to the view before the last jump: Fit, zoom to the selection, Every width, a press on the minimap or a saved view. A pan, a scroll or a zoom with the wheel is no jump.
- While the view moves, a minimap of the whole board shows at the bottom right, above the zoom pill: the cards filled, the things outlined, the view as a frame. Press on it to bring the view there, or drag the frame. It goes a moment after the view stops, unless the pointer is on it.
- With two or more width cards, the cards scroll together: scroll one, and the others go to the same section. "Cards scroll together" in the width pill's More turns it off and on.
- Saved views and the choice to scroll together are kept in this browser, the views for each draft. They are not part of the draft, so they never make a change to undo.

## Moving and arranging things

- A thing you move snaps, within 6 px on the screen, to the edges and centres of the other things, of the cards and of the sections the cards show, to a gap equal to one between two other things, and to a gap that is one of the kit's spacing tokens. Guides show what it holds to, and a distance names its token, for example `space-24 · 24 px`.
- Drag the label of one selected thing, and every selected thing moves with it. Hold `Ctrl` (`Cmd`) to move freely and `Shift` to keep to one axis. `Esc` puts the things back.
- `Shift` and a drag on the empty board draws a rectangle, and every thing it touches joins the selection. It picks only things, never an element of the page.
- With two or more things selected, Properties shows "Arrange N things": align them left, by their centres or right, at the top, by their middles or at the bottom; distribute them across or down, which keeps the first and the last and makes the gaps between them equal; or Tidy up, which lays them out in the order they stand, as a row, a column or a grid, with the spacing token nearest their gaps.
- When the selected things stand in a row or a column, a handle sits in each gap. Drag one to set every gap of the row at once. It snaps to the nearest spacing token; with `Ctrl` (`Cmd`) it goes free.
- The arrow keys nudge the selected things by 1 px, with `Shift` by 10 px.

A move, an arrangement, a gap drag and a run of arrow presses are one undo step each. The keys for all of this are in the editor's [key table](editor.md#zoom-pan-and-panels), and `?` lists them in the studio.
