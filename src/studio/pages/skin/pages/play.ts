// The player and the start page's flows (flows design): `/play/<slug>` is one frame under a slim
// bar, and the window never scrolls; the flows' section on the start page is the drafts' grid.
// Studio tokens only (`--st-*`); shared classes are `../` (`k-`). The bar is the shared `.k-bar`.

export const SKIN_PLAY = `
.play {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: var(--st-size-bar) minmax(0, 1fr);
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}
.play-stage { display: grid; min-width: 0; min-height: 0; }
.play-stage > iframe { width: 100%; height: 100%; border: 0; }
.play-empty { place-self: center; padding: var(--st-space-16); text-align: center; }
.play-flow { color: var(--st-color-ink-mid); }
.play-screen { display: flex; align-items: baseline; gap: var(--st-space-8); min-width: 0; font-weight: var(--st-font-weight-medium); }
.play-screen > .k-meta { font-weight: normal; }
/* Over the frame at the bottom, so a note the press leaves never moves the page under it. */
.play-note {
  position: fixed;
  bottom: var(--st-space-16);
  left: 50%;
  z-index: 40;
  max-width: calc(100vw - 2 * var(--st-space-16));
  margin: 0;
  padding: var(--st-space-8) var(--st-space-12);
  transform: translateX(-50%);
  font-size: var(--st-font-size-sm);
}
.play-note:empty { display: none; }
/* Below 768 px the words give way to their icons, and the step to the title. */
@media (max-width: 767.98px) {
  .play-bar .k-bar-word, .play-step, .play-flow { display: none; }
}
.flow-list { display: grid; gap: var(--st-space-12); min-width: 0; }
.flow-list .gallery-head { margin-bottom: 0; }
`;
