// The Kit pages: the library's cards of `/kit`; on a kit's page the menu of kits, the search and
// the parts on the left, swatches, scales, type samples, icons, components that fold.
// Plan 18, task E. Studio tokens only (`--st-*`); shared classes are `../` (`k-`).
//
// What a token sets on its swatch, bar, corner or sample (a background, `--size`, a font size) comes
// from rules the page writes into its own style block (`views/kit-tokens.ts`).

export const SKIN_KIT = `
/* The block of the page of a kit that cannot be read is the Guide's; what is long in it breaks or
   is cut, never widens it. */
.kit-page .info-block-in > * { min-width: 0; max-width: 100%; }
.kit-page .info-block h1 { overflow-wrap: anywhere; }
.kit-lead-line { display: block; overflow-wrap: anywhere; }
.kit-cmd { width: fit-content; min-width: min(470px, 100%); max-width: 100%; }
/* A command box at rest is white with a thin line, never grey. */
.kit-cmd .k-cmd, .kit-learn .k-cmd {
  min-height: 38px;
  /* A long command wraps: it keeps room above and below. */
  padding: var(--st-space-6) var(--st-space-6) var(--st-space-6) var(--st-space-12);
  border-radius: var(--st-radius-md);
  background: var(--st-color-panel);
  box-shadow: inset 0 0 0 1px var(--st-color-line);
}
/* \`/kit\`: the library's cards, wider than a draft's. A card is one surface: the picture to its
   edges, the words under it. */
.kit-library .lib-grid { grid-template-columns: repeat(auto-fill, minmax(min(310px, 100%), 1fr)); gap: var(--st-space-16); }
.kit-lib-card {
  position: relative;
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--st-color-line);
  border-radius: var(--st-radius-lg);
  background: var(--st-color-panel);
  transition: border-color var(--st-motion-fast) var(--st-ease-out);
}
.kit-lib-card:hover { border-color: var(--st-color-line-strong); }
.kit-lib-card:has(a:focus-visible) { outline: 2px solid var(--st-color-accent); outline-offset: 2px; }
.kit-lib-card a:focus-visible { outline: none; }
/* The newest large on two thirds, two smaller beside it; a picture alone takes it all. */
.kit-lib-picture {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  grid-template-rows: repeat(2, minmax(0, 1fr));
  gap: 1px;
  height: 190px;
  border-bottom: 1px solid var(--st-color-line);
  background: var(--st-color-line);
}
.kit-lib-picture > img { width: 100%; height: 100%; min-height: 0; object-fit: cover; object-position: top left; }
.kit-lib-picture > img:first-of-type { grid-row: 1 / 3; }
.kit-lib-picture > img:only-of-type { grid-column: 1 / -1; }
.kit-lib-picture > .kit-lib-tag { position: absolute; bottom: var(--st-space-8); left: var(--st-space-8); }
.kit-lib-tag {
  justify-self: start;
  margin: 0;
  padding: var(--st-space-2) var(--st-space-8);
  border: 1px solid var(--st-color-line);
  border-radius: var(--st-radius-sm);
  background: var(--st-color-panel);
  font-size: var(--st-font-size-sm);
  font-weight: var(--st-font-weight-medium);
}
.kit-lib-text { display: grid; gap: var(--st-space-4); padding: var(--st-space-12) var(--st-space-16) var(--st-space-16); }
.kit-lib-head { display: flex; align-items: center; justify-content: space-between; gap: var(--st-space-8); min-height: var(--st-size-target); }
.kit-lib-head h3 { min-width: 0; margin: 0; overflow-wrap: anywhere; font-size: var(--st-font-size-lg); font-weight: var(--st-font-weight-medium); }
.kit-lib-head h3 > a { text-decoration: none; }
/* The whole card is the link. */
.kit-lib-head h3 > a::after { content: ""; position: absolute; inset: 0; }
.kit-lib-head > .k-chip { flex: none; }
.kit-lib-dots { display: flex; flex: none; padding-left: var(--st-space-6); }
.kit-lib-dots > span {
  width: var(--st-size-icon);
  height: var(--st-size-icon);
  margin-left: calc(-1 * var(--st-space-6));
  border-radius: var(--st-radius-full);
  box-shadow: 0 0 0 2px var(--st-color-panel);
}
.kit-lib-meta { display: flex; flex-wrap: wrap; margin: 0; font-size: var(--st-font-size-sm); }
/* The dot ends a line, never starts one. */
.kit-lib-meta > *:not(:last-child)::after { content: "·"; margin: 0 var(--st-space-6); }
/* "Learn a kit": the menu is the library's "New draft" one, with more room between its two ways
   than inside one. */
.bar-list.kit-learn { gap: var(--st-space-16); }
.kit-learn-way { display: grid; gap: var(--st-space-6); min-width: 0; }
.kit-learn-way > p { margin: 0; }
/* The card of the page of a kit that cannot be read. */
.kit-add-cards { grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); }

/* A kit's page: the library's side (\`library.ts\`) with the menu of kits above the search, and
   the head above the parts on the right. */
.kit-menu > summary {
  justify-content: space-between;
  width: 100%;
  min-height: 40px;
  background: var(--st-color-panel);
  box-shadow: inset 0 0 0 1px var(--st-color-line);
}
.kit-menu > .bar-list { right: 0; max-width: none; }
.lib-head.kit-head { display: grid; justify-items: start; gap: var(--st-space-6); }
.kit-head > * { min-width: 0; max-width: 100%; margin: 0; overflow-wrap: anywhere; }
.kit-head + .kit-main { margin-top: var(--st-space-16); }

.kit-main, .kit-view { display: grid; gap: var(--st-space-16); min-width: 0; }
.kit-main { scroll-margin-top: calc(var(--st-size-bar) + var(--st-space-16)); }
.kit-part { display: grid; gap: var(--st-space-12); }
.kit-part h2 { scroll-margin-top: calc(var(--st-size-bar) + var(--st-space-16)); }
/* A token section or the problems: a card, with its count beside the heading. */
.kit-part.kit-card { gap: var(--st-space-12); min-width: 0; }
.kit-part-head { display: flex; align-items: baseline; gap: var(--st-space-8); }
.kit-part-head h2 { font-size: var(--st-font-size-lg); }
.kit-list { margin: 0; padding-left: var(--st-space-16); overflow-wrap: anywhere; }
.kit-list code, .kit-part code { color: var(--st-color-ink-mid); overflow-wrap: anywhere; }

/* Colours: a swatch, the name, the value and the contrast on white and on black. Icons: the
   picture the kit draws, cut from its sheet by a rule of the page, and the name. */
.kit-colors, .kit-icons {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: var(--st-space-12);
  margin: 0;
  padding: 0;
  list-style: none;
}
.kit-icons { grid-template-columns: repeat(auto-fill, minmax(148px, 1fr)); }
.kit-color, .kit-icon { display: flex; align-items: center; gap: var(--st-space-10); min-width: 0; }
.kit-swatch, .kit-glyph-tile {
  width: 40px;
  height: 40px;
  flex: none;
  border-radius: var(--st-radius-md);
  box-shadow: inset 0 0 0 1px var(--st-color-frame-edge);
}
.kit-glyph-tile { display: grid; place-items: center; background: var(--st-color-raised-strong); }
.kit-glyph { display: block; width: 32px; height: 32px; background-repeat: no-repeat; }
.kit-color-text { display: grid; min-width: 0; }
.kit-color-text > code { overflow-wrap: anywhere; }

/* Spacing and radius, drawn: a bar as long as the token, a corner as round as it. */
.kit-scale, .kit-corners, .kit-types, .kit-other { margin: 0; padding: 0; list-style: none; }
.kit-scale { display: grid; gap: var(--st-space-8); }
/* The note of the added tokens: the mark and its words. */
.kit-added-note { display: flex; align-items: center; gap: var(--st-space-6); margin: 0; }
.kit-scale-row {
  display: grid;
  grid-template-columns: minmax(120px, 200px) 56px minmax(0, 1fr);
  align-items: center;
  gap: var(--st-space-10);
}
.kit-bar {
  display: block;
  width: min(var(--size, 0px), 100%);
  height: var(--st-space-8);
  border-radius: 2px;
  background: var(--st-color-ink-mid);
}
.kit-corners { display: flex; flex-wrap: wrap; gap: var(--st-space-24); }
.kit-corner-item { display: grid; justify-items: start; gap: var(--st-space-4); }
.kit-corner {
  width: 56px;
  height: 56px;
  border-radius: min(var(--size, 0px), 28px);
  background: var(--st-color-raised-strong);
  box-shadow: inset 0 0 0 1px var(--st-color-frame-edge);
}

/* Type: a sample line in the kit's own font, at the token's size or weight. */
.kit-types { display: grid; }
.kit-type-row {
  display: grid;
  grid-template-columns: minmax(120px, 200px) 56px minmax(0, 1fr);
  align-items: baseline;
  gap: var(--st-space-10);
  padding: var(--st-space-8) 0;
  border-top: 1px solid var(--st-color-line);
}
.kit-type-row:first-child { border-top: 0; }
.kit-type-wide { grid-column: span 2; }
.kit-sample { overflow-wrap: anywhere; line-height: var(--st-line-height-tight); }
.kit-other-row {
  display: grid;
  grid-template-columns: minmax(120px, 200px) minmax(0, 1fr);
  align-items: baseline;
  gap: var(--st-space-10);
  padding: var(--st-space-6) 0;
  border-top: 1px solid var(--st-color-line);
}
.kit-other-row > span { overflow-wrap: anywhere; }
.kit-other-row:first-child { border-top: 0; }

/* Components: one surface each, folded to its name and what it is for; open, the framed
   examples beside the props. */
.kit-card {
  display: grid;
  gap: var(--st-space-8);
  padding: var(--st-space-16);
  border: 1px solid var(--st-color-line);
  border-radius: var(--st-radius-lg);
  background: var(--st-color-panel);
}
.kit-fold { padding: 0; }
.kit-fold summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: var(--st-space-2) var(--st-space-12);
  padding: var(--st-space-12) var(--st-space-16);
  border-radius: var(--st-radius-lg);
  list-style: none;
  cursor: pointer;
}
.kit-fold summary::-webkit-details-marker { display: none; }
.kit-fold summary:hover { background: var(--st-color-raised); }
.kit-fold summary > h3 { display: flex; align-items: center; gap: var(--st-space-8); font-size: var(--st-font-size-lg); }
.kit-fold summary > .k-quiet { grid-column: 1; overflow-wrap: anywhere; }
.kit-fold summary > .k-icon { grid-area: 1 / 2 / span 2; color: var(--st-color-ink-mid); }
.kit-fold details[open] > summary > .k-icon { rotate: 180deg; }
.kit-card-body {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  gap: var(--st-space-16);
  align-items: start;
  padding: var(--st-space-4) var(--st-space-16) var(--st-space-16);
}
.kit-card-body:not(:has(.kit-examples)) { grid-template-columns: minmax(0, 1fr); }
.kit-card-facts, .kit-examples { display: grid; gap: var(--st-space-8); min-width: 0; }
.kit-card h4 { color: var(--st-color-ink-mid); font-size: var(--st-font-size-sm); font-weight: var(--st-font-weight-medium); }
.kit-example { display: grid; gap: var(--st-space-6); margin: 0; }
.kit-example > figcaption { color: var(--st-color-ink-mid); }
.kit-frame {
  display: block;
  width: 100%;
  height: 120px;
  border: 0;
  border-radius: var(--st-radius-md);
  background: var(--st-color-canvas);
}
.kit-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--st-space-8); }
.kit-ref { display: block; width: 100%; height: auto; border-radius: var(--st-radius-md); }
.kit-source {
  margin: 0;
  padding: var(--st-space-8) var(--st-space-10);
  overflow: auto;
  border-radius: var(--st-radius-sm);
  background: var(--st-color-raised);
}
.kit-scroll { overflow: auto; }
.kit-props { width: 100%; border-collapse: collapse; font-size: var(--st-font-size-sm); }
.kit-props th { padding: 0 var(--st-space-8) var(--st-space-6) 0; color: var(--st-color-ink-mid); font-weight: var(--st-font-weight-regular); text-align: left; }
.kit-props td, .kit-props tbody th { padding: var(--st-space-6) var(--st-space-8) var(--st-space-6) 0; border-top: 1px solid var(--st-color-line); }
/* A prop's name is never cut in two: the table scrolls in its own box. */
.kit-part .kit-props code { overflow-wrap: normal; }
@media (max-width: 60rem) {
  .kit-card-body { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 1023px) {
  /* While the field holds words, what it finds comes right under it. */
  .kit-side:has([data-kit-search]:not(:placeholder-shown)) > .lib-nav { display: none; }
}
@media (min-width: 1024px) {
  /* The menu's list would be cut by a side that scrolls: here the parts under the field do. */
  .kit-page .kit-side { display: flex; flex-direction: column; overflow: visible; }
  .kit-side > .lib-nav {
    min-height: 0;
    overflow-y: auto;
    padding: var(--st-space-4);
    margin: calc(-1 * var(--st-space-4));
  }
}
`;
