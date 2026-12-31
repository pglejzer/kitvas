// The sketches page: `/sketches/<slug>` shows the quick sketches of a first screen side by side,
// each a 1280 x 800 frame scaled down, or one of them large. Studio tokens only (`--st-*`) but for
// the frame's geometry; shared classes are `../` (`k-`).

export const SKIN_SKETCHES = `
.sketches { --sketch-scale: 0.25; }
@media (min-width: 768px) {
  .sketches { --sketch-scale: 0.27; }
}
@media (min-width: 1280px) {
  .sketches { --sketch-scale: 0.3; }
}
.sketches-title { margin: 0; font-size: var(--st-font-size-lg); }
.sketches-lead { max-width: 70ch; margin: var(--st-space-8) 0 var(--st-space-24); color: var(--st-color-ink-mid); }
.sketches-draft { margin-bottom: var(--st-space-24); }
.sketches-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, calc(1280px * var(--sketch-scale)));
  gap: var(--st-space-24);
  margin: 0;
  padding: 0;
  list-style: none;
}
.sketches-tile { position: relative; display: grid; align-content: start; justify-items: start; gap: var(--st-space-8); }
.sketches-box {
  width: calc(1280px * var(--sketch-scale));
  height: calc(800px * var(--sketch-scale));
  overflow: hidden;
  border-radius: var(--st-radius-sm);
  box-shadow: 0 0 0 1px var(--st-color-line);
}
.sketches-frame {
  width: 1280px;
  height: 800px;
  border: 0;
  transform: scale(var(--sketch-scale));
  transform-origin: 0 0;
  pointer-events: none;
}
.sketches-open { font-weight: var(--st-font-weight-medium); text-decoration: none; }
/* The picture is the link too; the button stands over it. */
.sketches-open::after { content: ""; position: absolute; inset: 0; }
.sketches-tile > button { position: relative; z-index: 1; }
.sketches-tile:has(.sketches-open:focus-visible) {
  outline: 2px solid var(--st-color-accent);
  outline-offset: 4px;
}
.sketches-open:focus-visible { outline: none; }
.sketches-one {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(0, 1fr);
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
}
.sketches-name { margin: 0; font-size: inherit; font-weight: var(--st-font-weight-medium); }
.sketches-bar > .k-bar-mid { gap: var(--st-space-8); }
/* A sketch is drawn for a laptop: a narrower window scrolls it sideways. */
.sketches-stage { min-width: 0; min-height: 0; overflow-x: auto; overflow-y: hidden; }
.sketches-stage > iframe { display: block; width: 100%; min-width: 1280px; height: 100%; border: 0; }
/* The list of drafts that wait for a pick (\`/sketches\`): the same tiles, one per draft. */
.sketches-library { grid-template-columns: minmax(0, 1fr); align-content: start; }
.sketches-card-title { min-width: 0; max-width: 100%; margin: 0; font-size: inherit; overflow-wrap: anywhere; }
.sketches-meta { display: flex; flex-wrap: wrap; gap: var(--st-space-4) var(--st-space-12); margin: 0; }
.sketches-tile:hover > .card-menu > summary,
.sketches-tile:focus-within > .card-menu > summary { opacity: 1; }
.sketches-waiting {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  padding: var(--st-space-16);
  text-align: center;
}
/* The checkbox of the question before a pick. */
.sketches-keep {
  display: flex;
  align-items: center;
  gap: var(--st-space-8);
  min-height: var(--st-size-target);
  margin-top: var(--st-space-12);
}
/* Fixed, so the choice's line is seen in both views and moves nothing. */
.sketches-note {
  position: fixed;
  bottom: var(--st-space-16);
  left: 50%;
  z-index: 40;
  width: max-content;
  max-width: calc(100vw - 2 * var(--st-space-16));
  margin: 0;
  padding: var(--st-space-8) var(--st-space-12);
  transform: translateX(-50%);
  font-size: var(--st-font-size-sm);
}
.sketches-note:empty { display: none; }
/* Under a laptop's width the name gives way, so it never runs into the bar's ends. */
@media (max-width: 1279.98px) {
  .sketches-bar { grid-template-columns: auto minmax(0, 1fr) auto; }
}
/* Below 768 px the bar's end takes a row of its own, so the choose button keeps its words. */
@media (max-width: 767.98px) {
  .sketches-bar { grid-template-columns: auto minmax(0, 1fr); height: auto; padding-block: var(--st-space-6); }
  .sketches-bar > .k-bar-end { grid-column: 1 / -1; }
  .sketches-bar .k-bar-word { display: none; }
}
`;
