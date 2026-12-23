// The guest page: a bar over the canvas and the comments beside it. The canvas is the editor's,
// without the width handle and the compare controls. Below 768 px the bar keeps the title and the
// discs, its buttons stand in a bar at the bottom, and the comments are a sheet above that bar.
// Studio tokens only.

import { AWAY } from '../editor/shell/bar.ts';

export const SKIN_GUEST = `
.guest-page {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  grid-template-rows: var(--st-size-bar) minmax(0, 1fr);
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}
.guest-bar { grid-column: 1 / -1; }
.guest-page > .stage-canvas { grid-row: 2; grid-column: 1; }
.guest-comments {
  grid-row: 2;
  grid-column: 2;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
  width: var(--st-size-right);
  border-left: 1px solid var(--st-color-line);
  background: var(--st-color-panel);
}
.guest-page .card-handle, .guest-page .cmp-controls { display: none; }
.guest-actions { display: inline-flex; align-items: center; gap: var(--st-space-4); }
/* "People" is the bottom bar's: the bar's own discs open the list from 768 px. */
.guest-actions > [data-guest="open-people"] { display: none; }
.guest-actions .k-count:empty { display: none; }
.guest-nowhere:not(:empty) { padding: var(--st-space-8) var(--st-space-16) 0; }
.guest-note {
  position: absolute;
  top: calc(var(--st-size-bar) + var(--st-space-16));
  left: 50%;
  z-index: 50;
  translate: -50% 0;
  max-width: min(560px, calc(100vw - var(--st-space-32)));
  padding: var(--st-space-8) var(--st-space-12);
}
.guest-note:empty { display: none; }
@media (max-width: 767.98px) {
  .guest-page { grid-template-rows: var(--st-size-bar) minmax(0, 1fr) auto var(--st-size-bar); }
  .guest-page > .stage-canvas { grid-column: 1 / -1; }
  /* A row of its own, so the element a comment is about stays in view above it. */
  .guest-comments {
    grid-row: 3;
    grid-column: 1 / -1;
    width: auto;
    max-height: 60dvh;
    border-top: 1px solid var(--st-color-line);
    border-left: 0;
    border-radius: var(--st-radius-lg) var(--st-radius-lg) 0 0;
  }
  .guest-said, .guest-bar .share-name {
    ${AWAY}
  }
  .guest-bar .k-sep { display: none; }
  .guest-actions {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    justify-content: flex-end;
    height: var(--st-size-bar);
    padding: 0 var(--st-space-10);
    border-top: 1px solid var(--st-color-line);
    background: var(--st-color-panel);
  }
  .guest-actions > [data-guest="open-people"] { display: inline-flex; }
}
`;
