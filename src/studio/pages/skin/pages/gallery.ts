// A card of the start page: the picture, its tag and menu, and the text under it. The library it
// stands in is `library.ts`. Studio tokens only (`--st-*`); shared classes are `../` (`k-`).
//
// A card has no surface of its own: the picture has a thin edge and the text stands on the page's
// ground. The picture is a still the check wrote (`card.webp`), the top of the draft's page.

export const SKIN_GALLERY = `
.gallery-card {
  position: relative;
  display: grid;
  align-content: start;
  gap: var(--st-space-2);
  min-width: 0;
}
/* The picture's box keeps one proportion whatever the column's width, with a thin edge. */
.gallery-thumb {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 11;
  overflow: hidden;
  border: 1px solid var(--st-color-line);
  border-radius: var(--st-radius-lg);
  background: var(--st-color-panel);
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
.gallery-nopicture { margin: 0; font-size: var(--st-font-size-sm); }
/* Something is wrong: a small tag on the picture's lower left corner. */
.card-tag {
  position: absolute;
  bottom: var(--st-space-8);
  left: var(--st-space-8);
  max-width: calc(100% - 2 * var(--st-space-8));
  overflow: hidden;
  padding: var(--st-space-2) var(--st-space-8);
  border-radius: var(--st-radius-sm);
  background: var(--st-color-pop);
  box-shadow: var(--st-shadow-low);
  color: var(--st-color-fix);
  font-size: var(--st-font-size-sm);
  font-weight: var(--st-font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gallery-card > h3 {
  overflow: hidden;
  margin-top: var(--st-space-8);
  font-size: var(--st-font-size-lg);
  font-weight: var(--st-font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.gallery-name { text-decoration: none; }
/* The whole card is the link. */
.gallery-name::after { content: ""; position: absolute; inset: 0; border-radius: var(--st-radius-lg); }
.gallery-card:has(.gallery-name:focus-visible) {
  outline: 2px solid var(--st-color-accent);
  outline-offset: 2px;
}
.gallery-name:focus-visible { outline: none; }
/* One line that never wraps: the kit's name gives way, with an ellipsis. */
.gallery-card > .gallery-meta {
  display: flex;
  min-width: 0;
  overflow: hidden;
  font-size: var(--st-font-size-sm);
  line-height: var(--st-size-target);
  white-space: nowrap;
}
.gallery-meta > * { flex: none; }
.gallery-meta > * + *::before { content: "\\00b7"; margin: 0 var(--st-space-6); }
/* The kit's name is a link to that kit's drafts, lifted over the link that covers the card. */
.gallery-meta > .gallery-kit {
  position: relative;
  z-index: 1;
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--st-color-ink-mid);
  text-decoration: none;
  text-overflow: ellipsis;
}
.gallery-meta > .gallery-kit:hover, .gallery-meta > .gallery-kit:focus-visible {
  color: var(--st-color-ink);
  text-decoration: underline;
}
.gallery-meta > .gallery-kit:focus-visible { outline-offset: -2px; }
/* The menu on the picture's corner: it shows with the pointer or the focus on the card, and always
   where there is no hover. Its list is the bar's and lies over the cards after it. */
.bar-menu.card-menu {
  position: absolute;
  top: var(--st-space-8);
  right: var(--st-space-8);
  z-index: 1;
}
.bar-menu.card-menu[open] { z-index: 2; }
.card-menu > summary {
  background: var(--st-color-pop);
  box-shadow: var(--st-shadow-low);
  opacity: 0;
  cursor: pointer;
  transition: opacity var(--st-motion-fast) var(--st-ease-out);
}
.gallery-card:hover > .card-menu > summary,
.gallery-card:focus-within > .card-menu > summary,
.card-menu[open] > summary { opacity: 1; }
@media (hover: none) {
  .card-menu > summary { opacity: 1; }
}
/* The copy entry is a command box for the script's sake only: the command is never shown. */
.card-menu .card-copy { display: contents; }
.card-menu .card-copy > code { display: none; }
/* A phone-wide card says when, and what it is when it is no screen. */
@media (max-width: 40rem) {
  .gallery-meta > .gallery-kit, .gallery-meta > .card-version { display: none; }
  .gallery-meta > .gallery-kit + *::before,
  .gallery-meta > .gallery-kit + .card-version + *::before { content: none; }
  /* The first of two columns: the list reaches past the card's edge, not out of the window. */
  .lib-grid > li:nth-child(odd) > .card-menu > .bar-list {
    right: calc(-2 * var(--st-space-32));
  }
}
`;
