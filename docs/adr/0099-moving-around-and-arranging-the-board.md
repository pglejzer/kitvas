# 0099. Moving around and arranging the board

Date: 2026-11-28. Status: accepted. Plan 31, part A. Builds on ADR 0098.

## Context

Stage 1 of the board (ADR 0098) let a person drop a thing beside the page and move it by its label, one at a time, on a stage whose scrolled area ended a fixed room past the things. Tried in the lab it felt like a mock: the empty board could not be dragged, the area ran out, and there was nothing to line things up with. Design tools pan by the background or by Space, select several things with a rectangle, and snap them to each other with guides and distances. None of them snaps or measures in the design system's own spacing tokens (`docs/research/board-canvas/`).

## Decision

- **A plain drag on the empty board pans.** A press outside every card, thing, label and tool that moves more than `MOVE_PX` scrolls the view, and the click after it is swallowed; a press that does not move is a click and clears the selection, as before. Space and a drag, the middle button and the wheel still pan. Shift and a drag draws the selection rectangle, which takes every thing it touches.
- **The board has no edge, by native scrolling that grows.** The scrolled area is the box around the cards, every thing and the view, plus one room (the scroller's size at the zoom) past it on every side (`boardArea`). It is measured again when a pan, a scroll or a move ends, never while one runs, and the scroll moves by the change so the cards keep their place on the screen.
- **Things snap in the kit's spacing.** A move snaps each axis, within 6 screen pixels, to the edges and centres of the other things, the cards and the sections they show, to a gap equal to one between two other things in a row, and to a gap that is one of the kit's spacing tokens; the distance labels name the token (`space-24 · 24 px`). Align, distribute and Tidy up lay things out with the token nearest to their gaps. Ctrl moves freely and Shift keeps one axis. A move of several, an arrangement and a run of arrow nudges are one request and one undo step each.
- **Where the view was is the browser's.** Saved views and "cards scroll together" are kept in the browser (`localStorage`), not in the draft, so a view never makes a change to undo.

## Turned down

- **Figma's way: a plain drag draws the rectangle, and panning needs Space.** Around the page the board is mostly empty, and moving around it is more common than selecting several things there; the owner chose the pan.
- **Tools to switch (V and H).** A mode the person has to keep in mind, for what a modifier key does at once.
- **A camera of our own** (the world moved by a transform with no native scroll, as Figma and tldraw do). It is truly unbounded, but zoom, Fit, the wheel and the trackpad, compare's scroll and every measured box would be written again, and that code works today.
- **Saved views in `view.json`.** That file is rewritten whole by the editor and its writes are history steps; a view is not an edit.
