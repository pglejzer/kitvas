// The canvas (plan 18, task A; spec goal 5): the canvas ground with nothing drawn on it, the width
// cards with their labels and the frame shadow, the width handle, the pan, and the pills that
// float over it: width, cards and state at the top right, the lens pill at the top left (`lens.ts`),
// and the bottom row, the ask bar (`ask.ts`) and the zoom at the right. Plan 25: the top bars fit
// by steps, the bottom row by its grid.
// Studio tokens only (`--st-*`); shared classes are `../` (`k-`).
//
// The page script scales the world (`client/studio/canvas/canvas.ts`) and sets `--canvas-zoom` on
// it; the labels and the handle divide by it to keep their size on the screen. A thing of the
// board (plan 30, `client/studio/board/`) gets `--board-reach`, how far it draws above its box.

export const SKIN_EDITOR_STAGE = `
.stage-canvas {
  position: relative;
  display: grid;
  place-items: center;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  background: none;
  user-select: none;
}
.stage-canvas input, .stage-canvas textarea { user-select: text; }
.stage-scroll {
  position: absolute;
  inset: 0;
  overflow: auto;
  overscroll-behavior: contain;
}
.stage-sizer { position: relative; min-width: 100%; min-height: 100%; }
.stage-world {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  align-items: flex-start;
  gap: calc(2 * var(--st-space-24));
  width: max-content;
  margin: var(--st-space-32);
  transform-origin: 0 0;
}
.stage-scroll[data-live] .stage-world { margin: 0; }
.stage-shield { position: absolute; inset: 0; z-index: 2; cursor: grab; touch-action: none; }
.stage-scroll[data-panning],
.stage-scroll[data-panning] .stage-shield { cursor: grabbing; user-select: none; }
.stage-scroll[data-panning] iframe,
.side-screen[data-resizing] .stage-world iframe { pointer-events: none; }
.side-screen[data-resizing] { cursor: ew-resize; user-select: none; }
/* A version that is not built: one sentence and the command that builds it. */
.stage-empty {
  width: min(440px, calc(100% - 2 * var(--st-space-24)));
  border-radius: var(--st-radius-lg);
  background: var(--st-color-panel);
  box-shadow: var(--st-shadow-island);
}

/* A card: its label above, then the frame, set off by the frame shadow and no border of its own. */
.card-box { display: grid; flex: none; gap: var(--st-space-8); margin: 0; }
.card-caption {
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: var(--st-space-8);
  width: calc(100% * var(--canvas-zoom, 1));
  height: var(--st-space-24);
  overflow: hidden;
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-sm);
  line-height: var(--st-space-24);
  white-space: nowrap;
  transform: scale(calc(1 / var(--canvas-zoom, 1)));
  transform-origin: 0 100%;
}
.card-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--st-color-ink);
  font-weight: var(--st-font-weight-medium);
}
.card-size, .card-mark { flex: none; }
/* The card edits go to, in Edit: its label says so, and its frame is ringed in the accent. */
.card-mark { display: none; }
[data-mode="edit"] .card-box[data-editing] .card-mark { display: inline-flex; }
[data-mode="edit"] .card-box[data-editing] .card-frame > iframe {
  outline: 1px solid var(--st-color-accent);
  outline-offset: var(--st-space-4);
}
.card-frame { position: relative; width: max-content; max-width: none; overflow: visible; }
/* A draft is not themed: its frame keeps the light canvas a page has in a browser. Its height is
   the frame's own attribute, written for its width (frameHeight), so the canvas fits it once. */
.card-frame > iframe {
  display: block;
  box-sizing: content-box;
  min-height: 0;
  border: 0;
  border-radius: var(--st-radius-sm);
  color-scheme: light;
  background: Canvas;
  box-shadow: var(--st-shadow-frame);
}
/* An older version, read only: its frame is ringed by a dashed line. */
.card-box[data-viewing] .card-frame > iframe {
  outline: 1px dashed var(--st-color-line-strong);
  outline-offset: var(--st-space-4);
}

/* The board (plan 30): the things beside the cards, each its own frame cut down to its box. The
   host sits at the world's corner and takes no room; a thing's place is its transform. Above the
   cards, so a thing laid over one stays in sight. A thing is its element alone, as a layer on a
   design tool's canvas: no shadow, no rounded cut. One that paints no background of its own stands
   on the colour it stood on, in its own corners (ADR 0149). */
.stage-board { position: absolute; top: 0; left: 0; z-index: 1; width: 0; height: 0; }
.board-thing { position: absolute; top: 0; left: 0; margin: 0; will-change: transform; }
/* Preview hides a thing and keeps its frame laid out as it was, so it shows again unchanged: a
   frame with no box would lay its page out at no width, so here \`hidden\` keeps the box. */
.board-thing[hidden] { display: block !important; visibility: hidden; }
.board-cut { position: absolute; overflow: hidden; }
/* The light scheme of the page inside, so the browser draws no backdrop of its own behind it. */
.board-cut > iframe {
  position: absolute;
  display: block;
  border: 0;
  color-scheme: light;
}
/* The label: the thing's name above what it shows, plain on the canvas as a card's caption, one
   size on the screen at any zoom. Pressing it moves the thing; a click picks the thing's own box. */
.board-label {
  position: absolute;
  left: 0;
  bottom: calc(100% + var(--board-reach, 0px) + var(--st-space-8));
  display: flex;
  align-items: center;
  gap: var(--st-space-8);
  height: var(--st-space-24);
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-sm);
  line-height: var(--st-space-24);
  white-space: nowrap;
  transform: scale(calc(1 / var(--canvas-zoom, 1)));
  transform-origin: 0 100%;
  cursor: grab;
  touch-action: none;
}
.board-label:focus { outline: none; }
/* The name as a card's: the ink, medium. */
.board-name { color: var(--st-color-ink); font-weight: var(--st-font-weight-medium); }
.board-said { color: var(--st-color-review); }
/* The thing edits go to, in Edit: its name and its cut in the accent, as the edit card. A thing the
   board's rectangle touches while it is pulled (\`data-touched\`) has the same cut. */
[data-mode="edit"] .board-thing[data-editing] .board-name { color: var(--st-color-accent); }
[data-mode="edit"] .board-thing:is([data-editing], [data-touched]) > .board-cut {
  outline: 1px solid var(--st-color-accent);
  outline-offset: var(--st-space-4);
}
/* While a thing is moved no frame takes the pointer, and the hand holds it. */
.stage-world[data-moving], .stage-world[data-moving] .board-label { cursor: grabbing; }
.stage-world[data-moving] iframe { pointer-events: none; }

/* The width handle on the current card's right edge. */
.card-handle {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 100%;
  display: grid;
  place-items: center;
  width: calc(16px / var(--canvas-zoom, 1));
  cursor: ew-resize;
  touch-action: none;
}
.card-handle::after {
  content: "";
  width: calc(4px / var(--canvas-zoom, 1));
  height: calc(48px / var(--canvas-zoom, 1));
  border-radius: var(--st-radius-full);
  background: var(--st-color-line-strong);
}
.card-handle:hover::after { background: var(--st-color-ink-mid); }
.card-handle:focus-visible::after,
.side-screen[data-resizing] .card-handle::after { background: var(--st-color-accent); }
.card-handle:focus-visible { outline: none; }

/* The pills at the top right, one row: the state, then the width with More. The top left is the
   lens pill's; a long state name is cut, never the row wrapped. The row keeps its place: the fit
   (\`client/studio/canvas/fit/\`, \`data-fit\` on the canvas) narrows the bars' own content in steps
   until the two groups are 12px apart. 1: the Options pill loses its word (its own skin file).
   2: the width pill shows the width in use and More, whose rows then hold the presets. 3: the lens
   pill shows the lens in use and a menu (\`lens.ts\`), and the state's name is cut shorter.
   4: the row goes on a line of its own under the Lens pill. */
.pill-row {
  position: absolute;
  top: var(--st-space-12);
  right: var(--st-space-12);
  z-index: 3;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--st-space-6);
  max-width: calc(100% - 2 * var(--st-space-12));
}
.stage-canvas:is([data-fit="2"], [data-fit="3"], [data-fit="4"]) .pill-group > .pill-opt:not([aria-current]),
.stage-canvas:is([data-fit="2"], [data-fit="3"], [data-fit="4"]) .pill-more .pill-word { display: none; }
.stage-canvas:is([data-fit="3"], [data-fit="4"]) .pill-state > summary { max-width: 96px; }
/* 4: nothing more fits on the Lens pill's line, so the row stands under it, from the left, and
   wraps if it must. The canvas's room starts under it (\`--pill-line\` is a pill's line). */
.stage-canvas[data-fit="4"] {
  --pill-line: calc(var(--st-size-control) + 2 * var(--st-space-2) + var(--st-space-6));
}
.stage-canvas[data-fit="4"] .stage-scroll {
  top: calc(var(--st-space-12) + 2 * var(--pill-line));
}
.stage-canvas[data-fit="4"] [data-shell="dock"] {
  top: calc(var(--st-space-12) + var(--pill-line));
  right: auto;
  left: var(--st-space-12);
  flex-wrap: wrap;
  justify-content: flex-start;
}
/* The state pill comes first there, at the left, so its menu opens from its left edge. */
.stage-canvas[data-fit="4"] .pill-state > .pill-sizes { right: auto; left: 0; }
.pill-more .pill-size.pill-preset { display: none; }
.stage-canvas:is([data-fit="2"], [data-fit="3"], [data-fit="4"]) .pill-more .pill-size.pill-preset { display: flex; }
.pill-row > .k-pill { min-width: 0; }
.pill-state { min-width: 0; }
.pill-state > summary { max-width: 160px; }
.pill-state-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pill-group { display: flex; align-items: center; gap: var(--st-space-2); }
.pill-opt:hover, .pill-opt[aria-current] {
  background: var(--st-color-raised-strong);
  color: var(--st-color-ink);
}
.pill-opt[aria-current] { font-weight: var(--st-font-weight-bold); }
.pill-num { color: var(--st-color-ink-mid); font-weight: var(--st-font-weight-regular); }
.pill-field {
  display: inline-flex;
  align-items: center;
  gap: var(--st-space-4);
  margin: 0;
  padding: var(--st-space-2) var(--st-space-8);
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-sm);
}
.pill-number { width: 72px; text-align: right; }
/* At a width that is not a preset the checks' marks are hidden: a mark at the pill's end. */
.pill-mark, .pill-mark:hover { color: var(--st-color-review); }

/* The menus of the pills, the state and More, open downwards from their button: sections of rows,
   a hairline between sections, a label above each. A 1px tick after a width: the kit has a
   breakpoint there. Both menus scroll when the canvas is short. */
.pill-more > summary, .pill-state > summary { gap: var(--st-space-4); }
.pill-sizes {
  position: absolute;
  top: calc(100% + var(--st-space-8));
  right: 0;
  z-index: 5;
  display: grid;
  gap: var(--st-space-2);
  max-height: min(70vh, 520px);
  overflow-y: auto;
}
.pill-menu:not([open]) > .pill-sizes { animation: none; }
.pill-block, .pill-set { display: grid; }
.pill-block + .pill-block, .pill-more > .pill-sizes > * + * {
  margin-top: var(--st-space-4);
  padding-top: var(--st-space-4);
  border-top: 1px solid var(--st-color-line);
}
.pill-head { margin: 0; padding: var(--st-space-4) var(--st-space-8) var(--st-space-2); }
.pill-count { display: flex; gap: var(--st-space-2); padding: 0 var(--st-space-4); }
.pill-count > .pill-opt { flex: 1; justify-content: center; }
.pill-states .k-icon { margin-left: auto; color: var(--st-color-accent); }
.pill-width { display: inline-flex; align-items: center; justify-content: flex-end; gap: var(--st-space-6); }
.pill-tick { width: 1px; height: var(--st-space-12); background: var(--st-color-ink-mid); }

/* The bottom row, CSS only: three columns. The ask bar is the middle one and the zoom pill the last,
   which is never narrower than the pill; the two outer columns share what is left. So the ask bar
   stays in the middle of the canvas while there is room, then moves left, then narrows, and never
   goes under the zoom pill. The row takes no pointer of its own; the bars do. */
.stage-foot {
  position: absolute;
  right: var(--st-space-12);
  bottom: var(--st-space-12);
  left: var(--st-space-12);
  z-index: 3;
  display: grid;
  grid-template-columns: 1fr minmax(0, 480px) 1fr;
  align-items: end;
  pointer-events: none;
}
.stage-foot > * { pointer-events: auto; }
/* The zoom pill: −, the percent, +, and the menu that opens upwards. Its margin is the gap the
   ask bar keeps from it. */
.pill-zoom { grid-column: 3; grid-row: 1; justify-self: end; margin-left: var(--st-space-12); }
.pill-zoom:empty { display: none; }
.pill-level { width: 56px; text-align: center; }
.pill-zoom[data-fit] .pill-level { font-weight: var(--st-font-weight-bold); }
.pill-menu { position: relative; display: flex; }
.pill-menu > summary { list-style: none; }
.pill-menu > summary::-webkit-details-marker { display: none; }
.pill-menu[open] > summary { background: var(--st-color-raised-strong); color: var(--st-color-ink); }
.pill-list {
  position: absolute;
  right: 0;
  bottom: calc(100% + var(--st-space-8));
  z-index: 5;
  display: grid;
}
/* A closed menu's list keeps no finished entrance, so it rises in again when the menu opens. */
.pill-menu:not([open]) > .pill-list { animation: none; }
.pill-list > [aria-pressed="true"] { font-weight: var(--st-font-weight-bold); }
`;
