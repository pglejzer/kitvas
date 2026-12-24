// The guest page: a bar over the canvas and the comments beside it. The canvas is the editor's,
// without the width handle and the compare controls. Below 768 px the bar keeps the title and the
// discs, its buttons stand in a bar at the bottom, and the comments are a sheet above that bar.
// There the draft fills the canvas edge to edge in the phone's own size (`data-own`), until the
// guest asks for the host's view. Studio tokens only.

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
/* The end keeps its buttons whole: where the bar is full, the middle's line clips. */
.guest-bar {
  grid-column: 1 / -1;
  grid-template-columns: minmax(0, 1fr) auto minmax(max-content, 1fr);
}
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
/* "People" and "Host's view" are the bottom bar's: from 768 px the bar's own discs open the list,
   and the host's view is the only one. */
.guest-actions > [data-guest="open-people"], .guest-actions > [data-guest="view"] {
  display: none;
}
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
/* No draft on the screen: the note is the page's one sentence, in the middle of the window. The
   other parts keep their place for a connection that comes back, and so do the comments' cloud and
   menu, which stand beside the page. */
.guest-page[data-gone] > :not(.guest-note), .guest-page[data-gone] ~ * { visibility: hidden; }
.guest-page[data-gone] .guest-note {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--st-space-16);
  inset: 0;
  translate: none;
  width: fit-content;
  height: fit-content;
  margin: auto;
  background: none;
  box-shadow: none;
  font-size: var(--st-font-size-2xl);
  font-weight: var(--st-font-weight-medium);
  line-height: 1.3;
  text-align: center;
}
.guest-note > .k-btn { font-size: var(--st-font-size-md); }
/* Below this the top bar has no room for names beside the discs; the discs open the list. */
@media (max-width: 1023.98px) {
  .guest-bar .share-name {
    ${AWAY}
  }
}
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
  .guest-said {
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
    padding: 0 var(--st-space-4);
    border-top: 1px solid var(--st-color-line);
    background: var(--st-color-panel);
  }
  /* Four buttons hold on one line of a 360 px phone. */
  .guest-actions > .k-btn { padding-inline: var(--st-space-8); }
  .guest-actions > [data-guest="open-people"] { display: inline-flex; }
  .guest-actions > [data-guest="view"] { display: inline-flex; margin-right: auto; }
}
/* The phone's own size: the draft alone, as the page would be on this phone. The others' pointers
   over the empty board are placed for the host's layout. */
.guest-page[data-own] .card-caption,
.guest-page[data-own] .pill-zoom,
.guest-page[data-own] .share-pointers { display: none; }
.guest-page[data-own] .card-box { gap: 0; }
.guest-page[data-own] .card-frame > iframe { border-radius: 0; box-shadow: none; }
`;
