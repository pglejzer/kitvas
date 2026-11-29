// Moving around the board (plan 31, part A): the grab cursor over the empty board, the selection
// rectangle, the minimap, the saved views in the zoom pill's menu and its Back button, and the
// width control's "Cards scroll together" button (`client/studio/canvas/`, `client/studio/board/
// marquee.ts`). Studio tokens only (`--st-*`); nothing here covers the canvas's work, and the
// minimap keeps clear of the bottom row (`.stage-foot`).

export const SKIN_EDITOR_NAVIGATION = `
/* A plain press on the empty board pans it (\`client/studio/canvas/pan.ts\`): the open hand shows
   over the board only, never over a card or a thing, and the closed one while it pans. */
.stage-scroll { cursor: grab; }
.card-box, .board-thing { cursor: default; }
.stage-scroll[data-panning] * { cursor: grabbing; }
.stage-scroll[data-marquee], .stage-scroll[data-marquee] * { cursor: crosshair; }

/* The rectangle that picks things (Shift and a press on the board, in Edit), in the guides layer of
   the world: its line keeps one pixel on the screen at any zoom. */
.board-marquee {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 4;
  box-sizing: border-box;
  border: calc(1px / var(--canvas-zoom, 1)) solid var(--st-color-accent);
  background: var(--st-color-accent-soft);
  pointer-events: none;
}

/* The minimap (\`k-pop\`): at the canvas's bottom right, above the zoom pill (the bottom row's
   inset, the pill's height, then a gap), under the bottom row, so the zoom menu opens over it. */
.minimap {
  position: absolute;
  right: var(--st-space-12);
  bottom: calc(var(--st-space-12) + var(--st-size-control) + 2 * var(--st-space-2) + var(--st-space-8));
  z-index: 2;
  overflow: hidden;
  touch-action: none;
  cursor: pointer;
}
.minimap-mark, .minimap-view { position: absolute; top: 0; left: 0; box-sizing: border-box; }
.minimap-card { background: var(--st-color-line-strong); }
.minimap-thing { border: 1px solid var(--st-color-ink-mid); }
.minimap-view {
  border: 1px solid var(--st-color-accent);
  background: var(--st-color-accent-soft);
  cursor: grab;
}

/* The saved views in the zoom pill's menu: each a row of its name, rename and delete; six rows
   show, the rest scroll. */
.pill-views { display: grid; max-height: calc(6 * var(--st-size-control)); overflow-y: auto; }
.pill-view { display: flex; align-items: center; gap: var(--st-space-2); }
.pill-view > .k-menu-item { flex: 1; min-width: 0; }
.pill-view > .k-menu-item > span { overflow: hidden; text-overflow: ellipsis; }
.pill-view-name { flex: 1; min-width: 0; }
.pill-views-empty { margin: 0; padding: var(--st-space-4) var(--st-space-8); }

/* "Cards scroll together" in the width control's More: a tick while it is on. */
.pill-together .k-icon { color: var(--st-color-accent); }
.pill-together[aria-pressed="false"] .k-icon { visibility: hidden; }
`;
