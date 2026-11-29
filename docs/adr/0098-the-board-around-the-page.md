# 0098. The board around the page: each thing a frame of its own

Date: 2026-11-28. Status: accepted, changed in part by ADR 0104. Plan 30, part A, stage 1.

## Context

The editor shows a version's page on an empty stage. A person who wants to try a component before it goes into the page, or keep an element aside for a while, has nowhere to put it: the page is real code, so anything in it lands in the layout. Design tools keep a board around their frames for this. The editor already talks to several frames of one build (the width cards), takes a new build into each in place (ADR 0058) and draws one kit example a frame in the catalog.

## Decision

- **A thing is code beside the sections.** One element with its subtree in `src/tsx/board/<Name>.tsx` and `src/scss/board/<kebab>.scss`, its root a plain wrapper. Its ids are element ids like any (`board/<Name>:div`), so inspect, the style source, the structural operations and the rename log need nothing new. At most 30 things a version (`board-full`).
- **Where a thing lies is not code.** `x`, `y`, the box's width and the width of the card it was taken at live in `board/things.json` beside `src/` (`src/shared/values/board.ts`), copied to the next version and outside the build's key: placing a thing builds nothing. Never a `position`, offset or transform in a draft.
- **Each thing is a small frame of its own,** a frame of the version's build asked for one thing (`?thing=<Name>`), its window as wide as the card it was taken at, so the kit's media queries answer as they did there. The page cuts the frame to the box the frame tells plus its shadow's reach. After an edit only the frames whose own files changed take the new build.
- **The editor's ops** `addThing`, `placeThing` and `removeThing` work as the section ops do, with server-made inverses, so undo and redo give the files and the board file back byte for byte. What goes into a thing goes by `insertElement`.
- **The board is the editor's.** It shows in Edit, never while comparing, for a rework's original or in a craft draft. Checks, the hand-off, the Figma export and the layer walk read the page only.

## Turned down

- **One large frame under the cards for every thing.** Its window would be as wide as the board, so every thing would draw in its desktop form; a frame thousands of pixels wide scaled by the zoom is the largest risk of stutter; and placing things inside it is a second mechanism in the frame.
- **Pictures, and the real element only when opened.** A screenshot takes seconds (ADR 0075), so nothing would happen on the fly, and a picture cannot be edited.

## Measured

On 2026-11-28, 20 things beside a kitvas-ui page in a 1280 by 800 window at about 144 Hz (median frame 6.9 ms): moving one by its label, 539 frames, longest 9.9 ms; scrolling the stage, longest 7.4 ms; zooming, one long frame at the start of a gesture (27 to 41 ms), which the stage without the board shows too (28 ms). Not measured yet: 60 Hz and the tab's memory with 30 things.
