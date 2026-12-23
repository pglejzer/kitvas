// The options of a version on the canvas (plan 25): the Options pill in the pill row and its menu,
// which opens over the canvas and moves nothing. Studio tokens only (`--st-*`); shared classes are
// `../` (`k-`), the menu's sections are the pill menus' own (`stage.ts`). The markup is
// `src/studio/pages/draft/options-menu.ts`, the script `client/studio/options/`. Step 1 of the fit
// takes the pill's word away (`client/studio/canvas/fit/`).

export const SKIN_EDITOR_OPTIONS = `
/* The pill: an icon, the word, the count, a dot off the defaults, a chevron. */
.pill-options > summary { gap: var(--st-space-6); }
.pill-options > summary > .pill-count { display: inline; padding: 0; }
.pill-off {
  display: inline-block;
  width: var(--st-space-6);
  height: var(--st-space-6);
  border-radius: var(--st-radius-full);
  background: var(--st-color-accent);
}
.stage-canvas:is([data-fit="1"], [data-fit="2"], [data-fit="3"], [data-fit="4"]) .pill-options .pill-word {
  display: none;
}

/* Every value has a check at its row's end, seen on the value in use: the menu keeps its width. */
.pill-options .k-menu-item > .k-icon { margin-left: auto; color: var(--st-color-accent); }
.pill-options .k-menu-item:not([aria-current]) > .k-icon { visibility: hidden; }

/* At step 4 the pill may stand anywhere along the second line: its menu opens from the row's left
   edge, inside the canvas. */
.stage-canvas[data-fit="4"] .pill-options { position: static; }
.stage-canvas[data-fit="4"] .pill-options > .pill-sizes { right: auto; left: 0; }

/* The values that differ, after the card's size in its label above the page. */
.opt-caption {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  color: var(--st-color-ink-mid);
  text-overflow: ellipsis;
}
.opt-caption:not(:empty)::before { content: "\\00b7\\00a0"; }
`;
