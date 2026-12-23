// The draft page below 768 px (plan 33): for viewing and comments; editing starts at 768. One
// media query on the editor's own markup, the same line as `PHONE_QUERY` of
// `client/studio/shell/layout.ts`, so the editor from 768 px up reads none of it. Studio tokens
// only (`--st-*`); shared classes are `../` (`k-`).
//
// The bar splits around the body: the header takes no box (`display: contents`), its start is the
// top bar (the mark, the title, the version menu), its end the bottom bar (Claude's dot, the
// findings, the notes, View and More), and Preview | Edit is not drawn. The bar's width rules
// (`bar.ts`) have no container here, so this file hides what the phone hides. The rails go and
// the canvas takes the width; the panel the narrow window opens over the canvas (`body.ts`) is a
// sheet across the bottom of the body.

import { AWAY } from './bar.ts';

export const SKIN_EDITOR_PHONE = `
@media (max-width: 767.98px) {
  .side-screen {
    grid-template-rows: var(--st-size-bar) minmax(0, 1fr) var(--st-size-bar);
    grid-template-areas: "top" "body" "foot";
  }
  .bar-editor { display: contents; }
  /* Each half takes what the bar had: its place over the body, its fill and its padding, and in
     Flush its hairline on the side that meets the body. */
  .bar-editor > .k-bar-start, .bar-editor > .k-bar-end {
    position: relative;
    z-index: 30;
    padding: 0 var(--st-space-10) 0 var(--st-space-12);
    background: var(--st-color-panel);
  }
  .bar-editor > .k-bar-start { grid-area: top; }
  .bar-editor > .k-bar-end { grid-area: foot; }
  /* The bottom bar holds its buttons in one row down to 360 px, so they sit closer; the findings'
     dot keeps a button of the target size. */
  .bar-editor > .k-bar-end { gap: var(--st-space-2); }
  .bar-editor > .k-bar-end .k-btn { min-width: var(--st-size-target); padding: 0 var(--st-space-6); }
  .bar-editor > .k-bar-mid { display: none; }
  :root[data-panels="flush"] .bar-editor > .k-bar-start { border-bottom: 1px solid var(--st-color-line); }
  :root[data-panels="flush"] .bar-editor > .k-bar-end { border-top: 1px solid var(--st-color-line); }
  /* The opening mark keeps the screen's parts unseen, and the header draws nothing of its own. */
  .side-screen[data-opening] > .bar-editor > * { opacity: 0; }
  /* Not drawn: the crumb (the mark links home), the session line, undo and redo, the bar's Compare
     (More holds the same links), Undo save and Save version. */
  .bar-editor :is(.bar-crumb, .bar-slash, .bar-in-edit, [data-shell="compare"], [data-edit-unsave], .bar-save) {
    display: none;
  }
  /* Claude's words and the words of View and More give way; the dot and the icons stay. */
  .bar-editor .k-bar-status-words, .bar-editor .k-bar-word {
    ${AWAY}
  }
  /* The Notes button shows at no notes too, so a first note can be written: its script hides it
     then, and the base's rule for a hidden element is important. */
  [data-bar-notes][hidden] { display: inline-flex !important; }
  /* The bottom bar's menus and the View popover open upwards; the version menu's list keeps to the
     end of its button, so a long title never pushes it out of the window. */
  .k-bar-end .bar-list { top: auto; bottom: calc(100% + var(--st-space-6)); }
  .k-bar-start .bar-list { right: 0; left: auto; }
  .screen .view-pop { top: auto; bottom: calc(var(--st-size-bar) + var(--st-space-6)); }
  /* The rails go, the left one and the right panel while it is its rail: the canvas takes the
     width, with one gap on each side in Cards. */
  .side-body { grid-template-columns: 0 0 minmax(0, 1fr) 0; }
  .side-body > .stage-canvas { margin: 0; }
  .rail-nav, .side-panel[data-side="right"]:not([data-overlay]) { display: none; }
  /* The panel over the canvas is a sheet across the bottom of the body, as tall as it needs up to
     70 % of it, its top rounded in Cards and lined in Flush; its pane scrolls on its own. */
  .side-panel[data-overlay][data-side] {
    top: auto;
    bottom: 0;
    left: 0;
    right: 0;
    width: auto;
    max-width: none;
    max-height: 70%;
  }
  :root:not([data-panels="flush"]) .side-panel[data-overlay][data-side] {
    border-radius: var(--st-radius-lg) var(--st-radius-lg) 0 0;
  }
  :root[data-panels="flush"] .side-panel[data-overlay][data-side] { border-top: 1px solid var(--st-color-line); }
  /* Every toast of the screen stands above the bottom bar. */
  .screen .k-toast { bottom: calc(var(--st-size-bar) + var(--st-space-16)); }
}
`;
