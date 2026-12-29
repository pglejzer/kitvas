// A library page (`/` and `/kit`): the filters on the left, the grid of cards on the right. Below
// 1024 px one column: the search, the filters as one line that scrolls sideways, then the head.
// The markup is `pages/library/` and `pages/gallery.ts`; the cards of the drafts are `gallery.ts`.
// Studio tokens only (`--st-*`); shared classes are `../` (`k-`).

export const SKIN_LIBRARY = `
.start.library {
  grid-template-columns: minmax(0, 1fr);
  align-content: start;
  gap: var(--st-space-16);
  max-width: 1560px;
}
.lib-side { display: grid; align-content: start; gap: var(--st-space-12); min-width: 0; }
.lib-search > .k-field {
  min-height: 40px;
  background: var(--st-color-panel);
  box-shadow: inset 0 0 0 1px var(--st-color-line);
}
.lib-nav {
  display: flex;
  gap: var(--st-space-8);
  min-width: 0;
  overflow-x: auto;
  padding: var(--st-space-4);
  margin: calc(-1 * var(--st-space-4));
}
.lib-nav-group { position: relative; display: flex; flex: none; }
.lib-nav-group + .lib-nav-group {
  padding-left: var(--st-space-8);
  border-left: 1px solid var(--st-color-line);
}
.lib-nav ul { display: flex; gap: var(--st-space-8); margin: 0; padding: 0; list-style: none; }
/* In the one line the group titles are for screen readers only. */
.lib-nav-title {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.lib-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--st-space-8);
  min-height: 40px;
  padding: 0 var(--st-space-12);
  border-radius: var(--st-radius-md);
  background: var(--st-color-panel);
  box-shadow: inset 0 0 0 1px var(--st-color-line);
  text-decoration: none;
  white-space: nowrap;
  transition: background-color var(--st-motion-fast) var(--st-ease-out);
}
.lib-link:hover { background: var(--st-color-raised); }
.lib-link[aria-current] {
  background: var(--st-color-ink);
  color: var(--st-color-ground);
  font-weight: var(--st-font-weight-medium);
}
.lib-link[aria-current] > .k-meta { color: inherit; }
.lib-main { min-width: 0; }
.lib-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--st-space-12);
}
.lib-head > h1 { font-size: var(--st-font-size-2xl); }
.lib-actions { display: flex; flex-wrap: wrap; gap: var(--st-space-8); margin-left: auto; }
.lib-menu > summary { min-height: 40px; padding: 0 var(--st-space-12); cursor: pointer; }
.lib-menu > summary.k-btn-line { background: var(--st-color-panel); }
/* The main button keeps its fill while its menu is open. */
.lib-menu.lib-new[open] > summary { background: var(--st-color-accent); color: var(--st-color-on-accent); }
.lib-new > .bar-list {
  width: min(470px, calc(100vw - 2 * var(--st-space-16)));
  max-width: none;
  padding: var(--st-space-12);
}
[data-library-body] { display: grid; gap: var(--st-space-32); margin-top: var(--st-space-16); }
.lib-group > h2 {
  display: flex;
  align-items: center;
  gap: var(--st-space-8);
  margin-bottom: var(--st-space-12);
  font-weight: var(--st-font-weight-medium);
}
.lib-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
  gap: var(--st-space-24) var(--st-space-16);
  margin: 0;
  padding: 0;
  list-style: none;
}
.lib-more > summary {
  margin-top: var(--st-space-16);
  background: var(--st-color-panel);
  box-shadow: inset 0 0 0 1px var(--st-color-line);
  cursor: pointer;
  list-style: none;
}
.lib-more > summary::-webkit-details-marker { display: none; }
/* Once open the two grids read as one. */
.lib-more[open] > summary { display: none; }
.lib-more > .lib-grid { margin-top: var(--st-space-24); }
/* While words are typed a group with no hit is not shown, nor what counts the whole group. */
[data-searching] .lib-more > summary,
[data-searching] .lib-group > h2 > .k-count { display: none; }
[data-searching] .lib-group:not(:has([data-search]:not([hidden]))) { display: none; }
/* The cards a filter leaves out: only the search shows them. */
[data-search-only] { display: contents; }
:not([data-searching]) > [data-search-only] { display: none; }
@media (max-width: 40rem) {
  .lib-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--st-space-16) var(--st-space-12); }
  .lib-more > .lib-grid { margin-top: var(--st-space-16); }
}
@media (min-width: 1024px) {
  .start.library { grid-template-columns: 232px minmax(0, 1fr); gap: var(--st-space-32); }
  .library > .start-foot { grid-column: 1 / -1; }
  /* The side stays in view under the bar and scrolls on its own. */
  .lib-side {
    position: sticky;
    top: calc(var(--st-size-bar) + var(--st-space-16));
    align-self: start;
    gap: var(--st-space-16);
    max-height: calc(100vh - var(--st-size-bar) - var(--st-space-32));
    overflow-y: auto;
    padding: var(--st-space-4);
    margin: calc(-1 * var(--st-space-4));
  }
  .lib-nav { display: grid; gap: var(--st-space-16); overflow: visible; padding: 0; margin: 0; }
  .lib-nav-group { display: block; }
  .lib-nav-group + .lib-nav-group { padding-left: 0; border-left: 0; }
  .lib-nav ul { display: grid; gap: var(--st-space-2); }
  .lib-nav-title {
    position: static;
    width: auto;
    height: auto;
    margin: 0 0 var(--st-space-6) var(--st-space-12);
    clip-path: none;
    color: var(--st-color-ink-mid);
    font-size: var(--st-font-size-sm);
    font-weight: var(--st-font-weight-medium);
  }
  .lib-link { min-height: 32px; background: none; box-shadow: none; }
  .lib-link[aria-current] {
    background: var(--st-color-panel);
    box-shadow: inset 0 0 0 1px var(--st-color-line);
    color: var(--st-color-ink);
  }
}
`;
