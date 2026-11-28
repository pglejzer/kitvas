// Compare and the original of a rework (plan 18, task A; spec goal 6): the two versions as cards
// side by side, each with its label; the frames outline and tag the changed and added elements as
// before. Studio tokens only (`--st-*`); shared classes are `../` (`k-`).
//
// The compare sentence floats at the canvas's bottom centre: a comparison is never edited, so the
// ask bar of part 2 never needs that place while it shows.

export const SKIN_EDITOR_COMPARE = `
.cmp-summary {
  position: absolute;
  bottom: var(--st-space-12);
  left: 50%;
  z-index: 3;
  max-width: calc(100% - 320px);
  padding: var(--st-space-6) var(--st-space-12);
  translate: -50% 0;
  color: var(--st-color-ink);
  font-size: var(--st-font-size-sm);
}
.cmp-summary:empty { display: none; }
/* Side by side, Overlay and Swipe, above the sentence and clear of the bottom row's pills. Compare
   shows them; the editor's "Compare with the element" shows them while a thing lies over it. */
.cmp-controls {
  position: absolute;
  bottom: calc(var(--st-space-12) + 2 * var(--st-size-control));
  left: 50%;
  z-index: 3;
  align-items: center;
  translate: -50% 0;
}
.cmp-controls[hidden], .cmp-opacity[hidden] { display: none; }
.cmp-opacity { width: 96px; accent-color: var(--st-color-accent); }
/* The figure laid over a card (the script sets its transform, opacity and clip): above the cards,
   its label hidden, since the card's own label stands where it would. */
[data-over] { z-index: 2; }
[data-over] > figcaption { visibility: hidden; }
/* The swipe line, in the world: it keeps its width on the screen at any zoom, with a wider grip. */
.cmp-line {
  position: absolute;
  top: 0;
  left: 0;
  z-index: 3;
  width: calc(var(--st-space-12) / var(--canvas-zoom, 1));
  margin-left: calc(var(--st-space-12) / -2 / var(--canvas-zoom, 1));
  cursor: ew-resize;
  touch-action: none;
}
.cmp-line::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 50%;
  width: calc(2px / var(--canvas-zoom, 1));
  margin-left: calc(-1px / var(--canvas-zoom, 1));
  background: var(--st-color-accent);
}
/* The original's picture stands where a frame would, with the same shadow. */
.cmp-shot {
  display: block;
  max-width: none;
  height: auto;
  border-radius: var(--st-radius-sm);
  box-shadow: var(--st-shadow-frame);
}
/* A card with nothing to frame: a version not built, or an original without a picture. It stands
   where the frame would, with the frame's shadow. */
.cmp-empty {
  width: 390px;
  border-radius: var(--st-radius-sm);
  background: var(--st-color-panel);
  box-shadow: var(--st-shadow-frame);
}
/* The original's counts under its picture, kept at their size on the screen as the label is. */
.cmp-facts {
  display: grid;
  gap: var(--st-space-2);
  width: calc(100% * var(--canvas-zoom, 1));
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-sm);
  transform: scale(calc(1 / var(--canvas-zoom, 1)));
  transform-origin: 0 0;
}
`;
