// The board's arranging tools (plan 31, part A): the guide lines, the distance labels, the marks of
// equal gaps and the gap handles of a row, all in the layer `[data-board-guides]` of the world
// (`client/studio/board/guides.ts`, `client/studio/board/gap-handles.ts`). Studio tokens only
// (`--st-*`); a line or a label keeps its size on the screen as the things' labels do. They are
// drawn in the selection's colour, which shows on a white page and on the dark canvas alike.

export const SKIN_EDITOR_BOARD_TOOLS = `
/* The layer lies over the things and takes no pointer; only a gap handle does. A segment runs
   along x or y in world pixels and is one pixel thick on the screen, centred on its line. */
.board-guides {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 2;
  width: 0;
  height: 0;
  pointer-events: none;
}
.board-guide, .board-measure { position: absolute; background: var(--st-color-select); }
.board-guide[data-along="x"], .board-measure[data-along="x"] {
  height: calc(1px / var(--canvas-zoom, 1));
  transform: translateY(-50%);
}
.board-guide[data-along="y"], .board-measure[data-along="y"] {
  width: calc(1px / var(--canvas-zoom, 1));
  transform: translateX(-50%);
}
/* A distance's label in the middle of its segment, one size on the screen at any zoom. A gap that
   is a spacing token, or equal to another, is said in the accent. */
.board-measure-label, .board-gap-label {
  position: absolute;
  left: 50%;
  top: 50%;
  padding: 0 var(--st-space-4);
  border-radius: var(--st-radius-sm);
  background: var(--st-color-select);
  color: var(--st-color-on-select);
  font-size: var(--st-font-size-xs);
  font-variant-numeric: tabular-nums;
  line-height: var(--st-space-16);
  white-space: nowrap;
  transform: scale(calc(1 / var(--canvas-zoom, 1))) translate(-50%, -50%);
  transform-origin: 0 0;
}
.board-measure:is([data-token], [data-equal]) { background: var(--st-color-accent); }
.board-measure:is([data-token], [data-equal]) > .board-measure-label {
  background: var(--st-color-accent);
  color: var(--st-color-on-accent);
}

/* A handle in a gap of a selected row: a target of the pointer's size, a short bar across the
   gap in it. Its label shows on hover and while a handle is dragged, under the handle. */
.board-gap {
  position: absolute;
  display: grid;
  place-items: center;
  width: calc(var(--st-size-target) / var(--canvas-zoom, 1));
  height: calc(var(--st-size-target) / var(--canvas-zoom, 1));
  transform: translate(-50%, -50%);
  pointer-events: auto;
  touch-action: none;
}
.board-gap[data-axis="x"] { cursor: ew-resize; }
.board-gap[data-axis="y"] { cursor: ns-resize; }
.board-gap::after {
  content: "";
  border-radius: var(--st-radius-full);
  background: var(--st-color-select);
}
.board-gap[data-axis="x"]::after {
  width: calc(var(--st-space-2) / var(--canvas-zoom, 1));
  height: calc(var(--st-space-12) / var(--canvas-zoom, 1));
}
.board-gap[data-axis="y"]::after {
  width: calc(var(--st-space-12) / var(--canvas-zoom, 1));
  height: calc(var(--st-space-2) / var(--canvas-zoom, 1));
}
.board-gap:focus { outline: none; }
.board-gap-label {
  top: 100%;
  visibility: hidden;
  transform: scale(calc(1 / var(--canvas-zoom, 1))) translate(-50%, var(--st-space-4));
}
.board-gap:hover > .board-gap-label,
.board-guides[data-gap-drag] .board-gap-label { visibility: visible; }

/* The buttons on a thing's label (Put back; Use, Discard and Compare for Claude's variants): they
   sit in the label's row, which is what moves the thing, and keep the label's size on the screen. */
.board-marks { display: inline-flex; align-items: center; gap: var(--st-space-4); }
.board-marks:empty { display: none; }
.board-variant { color: var(--st-color-accent); }
.board-act {
  height: var(--st-space-24);
  padding: 0 var(--st-space-8);
  font-size: var(--st-font-size-xs);
  line-height: var(--st-space-24);
  cursor: pointer;
}
.board-act[aria-disabled="true"] { cursor: default; }
`;
