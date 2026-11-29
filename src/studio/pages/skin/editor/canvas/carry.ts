// An element carried across a card's edge (plan 31, part B): the spare frame that shows it at the
// pointer, the figure kept over its slot until the card takes the new build, and the catalog
// preview at a palette drop (`client/studio/board/carry/`). Studio tokens only (`--st-*`).

export const SKIN_EDITOR_CARRY = `
/* The spare frame, cut down to the carried element and moved by a transform in the world, as a
   thing's figure is. Hidden it stays laid out, so it is ready at the next carry. */
.board-spare {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  overflow: hidden;
  pointer-events: none;
  will-change: transform;
  border-radius: var(--st-radius-sm);
  box-shadow: var(--st-shadow-frame);
}
.board-spare[hidden] { display: block !important; visibility: hidden; }
.board-spare > iframe {
  position: absolute;
  display: block;
  border: 0;
  color-scheme: light;
  background: Canvas;
}
/* The frame a carry left keeps the pointer it holds while the other frames give it up. */
.stage-world[data-moving] iframe[data-carried] { pointer-events: auto; }
/* A palette component's catalog preview, drawn at twice the size, until its thing's frame draws. */
.board-stand {
  position: absolute;
  top: 0;
  left: 0;
  transform: scale(0.5);
  transform-origin: 0 0;
  pointer-events: none;
}
`;
