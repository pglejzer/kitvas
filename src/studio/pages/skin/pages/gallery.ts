// The Drafts list: the head row, the one grid of cards and its fold. The block above it is `start.ts`.
// Studio tokens only (`--st-*`); shared classes are `../` (`k-`).
//
// A card is one surface: the panel colour, a large radius and a low shadow. Nothing inside it has a
// fill and a border of its own; the picture sits on the canvas ground and the text is set apart
// by space alone. The picture is a still the check wrote (`card.webp`), the top of the draft's page.

export const SKIN_GALLERY = `
.gallery-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--st-space-12);
  margin-bottom: var(--st-space-16);
}
.gallery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  gap: var(--st-space-16);
  margin: 0;
  padding: 0;
  list-style: none;
}
.gallery-card {
  position: relative;
  display: grid;
  align-content: start;
  gap: var(--st-space-4);
  min-width: 0;
  padding: var(--st-space-8) var(--st-space-8) var(--st-space-12);
  border-radius: var(--st-radius-lg);
  background: var(--st-color-panel);
  box-shadow: var(--st-shadow-low);
}
/* The picture's box keeps the proportion of what it shows (1280 by 1050), whatever the column's width. */
.gallery-thumb {
  width: 100%;
  aspect-ratio: 1280 / 1050;
  overflow: hidden;
  border-radius: var(--st-radius-md);
  background: var(--st-color-canvas);
}
.gallery-picture {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: top;
}
/* No picture yet: the box stays and says so. A draft that cannot be read has an empty box. */
.gallery-thumb[data-empty] {
  display: grid;
  place-items: center;
  padding: var(--st-space-16);
  text-align: center;
}
.gallery-nopicture { margin: 0; }
.gallery-head > h2 { display: flex; align-items: center; gap: var(--st-space-8); font-size: var(--st-font-size-xl); }
.gallery-card > h3 { margin: var(--st-space-8) var(--st-space-4) 0; }
.gallery-name { text-decoration: none; }
/* The whole card is the link. */
.gallery-name::after { content: ""; position: absolute; inset: 0; border-radius: var(--st-radius-lg); }
.gallery-card:has(.gallery-name:focus-visible) {
  outline: 2px solid var(--st-color-accent);
  outline-offset: 2px;
}
.gallery-name:focus-visible { outline: none; }
.gallery-meta, .gallery-status { margin: 0 var(--st-space-4); }
.gallery-meta { display: flex; flex-wrap: wrap; }
.gallery-meta > * + *::before { content: "\\00b7"; margin: 0 var(--st-space-6); }
/* The kit's name is a link to that kit's drafts, lifted over the link that covers the card, as the
   delete button is. */
.gallery-kit {
  position: relative;
  z-index: 1;
  color: var(--st-color-ink-mid);
  text-decoration: none;
}
.gallery-kit:hover, .gallery-kit:focus-visible { color: var(--st-color-ink); text-decoration: underline; }
.gallery-status { display: flex; align-items: center; gap: var(--st-space-6); }
/* The fold (\`pages/start/fold.ts\`): the list shows two rows, the rows after them have no height and
   are cut off. The cards' own bottom margin stands in for the row gap, so a cut row leaves no gap.
   The grid's edge is moved out by what the cards' shadow and focus ring need. Without the page's
   script (no \`data-fold\` on the root) nothing is cut. */
.gallery-grid[data-fold] { gap: 0 var(--st-space-16); }
.gallery-grid[data-fold] > .gallery-card { margin-bottom: var(--st-space-16); }
:root[data-fold="shut"] .gallery-grid[data-fold] {
  grid-template-rows: auto auto;
  grid-auto-rows: 0;
  margin: -6px -6px 0;
  padding: 6px 6px 0;
  overflow: hidden;
}
/* A card cut off is also out of the tab order (the script marks it \`inert\`) and out of sight. */
:root[data-fold="shut"] .gallery-card[inert] { visibility: hidden; }
/* The search hides cards; a hidden card keeps no place in the grid. */
.gallery-card[hidden] { display: none; }
/* The search field, the kit menu and the filter share the head row's right end. The kit menu's list
   is the bar's (\`.bar-list\`): it opens under its button, inside the window. */
.gallery-tools { display: flex; flex-wrap: wrap; align-items: center; gap: var(--st-space-12); }
.gallery-search { width: 220px; max-width: 100%; }
/* While a search is typed the fold's cut is lifted (\`client/studio/start/fold.ts\`). */
:root[data-fold] [data-searching] .gallery-grid[data-fold] {
  grid-template-rows: none;
  grid-auto-rows: auto;
  margin: 0;
  padding: 0;
  overflow: visible;
}
@media (max-width: 40rem) {
  .gallery-grid { grid-template-columns: minmax(0, 1fr); }
  .gallery-tools, .gallery-search { width: 100%; }
  .gallery-kits > .bar-list { max-width: calc(100vw - 2 * var(--st-space-16)); }
}
`;
