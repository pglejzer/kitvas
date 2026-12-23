// The comments, on the host's draft page (a pane of the left rail, from 220 px) and on the guest's
// page (a column, or a sheet on a phone): the head, the composer and the threads under it, split by
// lines; the menu; and the cloud over an element's numbers. Studio tokens only (\`--st-*\`).

import { NUMBER_RULES } from '../../../brand/number.ts';

export const SKIN_EDITOR_COMMENTS = `
${NUMBER_RULES}
.comments {
  display: flex;
  flex: 1;
  flex-direction: column;
  height: 100%;
  min-width: 0;
  min-height: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
.comments-head {
  display: flex;
  align-items: center;
  gap: var(--st-space-8);
  padding: var(--st-space-14) var(--st-space-16) var(--st-space-10);
}
.comments-head > h2 { margin: 0; font-size: inherit; font-weight: var(--st-font-weight-bold); }
.comments-eye { width: var(--st-size-target); height: var(--st-size-target); margin-left: auto; }
.comments-composer {
  padding: 0 var(--st-space-12) var(--st-space-12);
  border-bottom: 1px solid var(--st-color-line);
}
/* The panel keeps its own place when the list changes, by one correction of the scroll. */
.comments-scroll { flex: 1; min-height: 0; padding-bottom: var(--st-space-12); overflow-anchor: none; }
.comments-none { margin: 0; }
.comments-list { margin: 0; padding: 0; list-style: none; }
.comments-card { min-width: 0; padding: var(--st-space-12) var(--st-space-16) var(--st-space-8); }
.comments-card + .comments-card { border-top: 1px solid var(--st-color-line); }
.comments-card[data-on] { background: color-mix(in srgb, var(--st-color-raised) 60%, transparent); }
.comments-entry {
  position: relative;
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  column-gap: var(--st-space-10);
  align-content: start;
  min-width: 0;
  padding-bottom: var(--st-space-10);
}
.comments-entry > * { grid-column: 2; min-width: 0; }
.comments-entry > .comments-mark { grid-row: 1; grid-column: 1; display: grid; justify-items: center; height: 22px; }
.comments-mark > .share-disc { width: 22px; height: 22px; }
/* From a comment's mark down to its last reply, in its author's colour. */
.comments-entry[data-more]::before {
  content: "";
  position: absolute;
  top: 25px;
  bottom: 1px;
  left: 10px;
  width: 2px;
  border-radius: var(--st-radius-full);
  background: color-mix(in srgb, var(--who) 45%, transparent);
}
.comments-line { display: flex; align-items: center; gap: var(--st-space-6); min-width: 0; }
.comments-facts {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--st-space-6);
  min-width: 0;
  min-height: 22px;
}
.comments-who { display: flex; align-items: center; gap: var(--st-space-6); min-width: 0; max-width: 100%; }
.comments-name {
  min-width: 0;
  overflow: hidden;
  color: var(--st-color-ink);
  font-weight: var(--st-font-weight-bold);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.comments-time, .comments-edited { white-space: nowrap; }
.comments-tools { display: flex; flex: none; align-items: center; margin-right: calc(-1 * var(--st-space-6)); }
.comments-tools > .k-icon-btn, .comments-sign { width: var(--st-size-target); height: var(--st-size-target); }
.comments-sign { display: inline-grid; place-items: center; color: var(--st-color-good); }
/* Clipped to its box: marks piled on one letter would draw over the threads above. */
.comments-text { margin: 1px 0 0; overflow: clip; overflow-wrap: anywhere; white-space: pre-wrap; line-height: 1.45; }
/* A done comment stays where it is, quieter. */
.comments-card[data-done] .comments-text, .comments-card[data-done] .comments-name { color: var(--st-color-ink-mid); }
.comments-card[data-done] .comment-number { opacity: 0.55; }
.comments-replies { margin: 0; padding: 0; list-style: none; }
.comments-foot {
  display: flex;
  align-items: center;
  gap: var(--st-space-2);
  min-width: 0;
  margin-left: var(--st-space-24);
}
.comments-foot .k-icon { width: 15px; height: 15px; }
/* With no count it would still take the button's inner gap. */
.comments-thumbs:empty { display: none; }
.comments-place, .comments-where {
  min-width: 0;
  margin-left: auto;
  margin-right: calc(-1 * var(--st-space-8));
  font-size: var(--st-font-size-xs);
}
.comments-where { padding: 0 var(--st-space-8); }
/* The shared rules fill a pressed button like a hovered one: a step more, so it still answers. */
.comments-thumb[aria-pressed="true"]:hover, .comments-done[aria-pressed="true"]:hover {
  background: var(--st-color-raised-strong);
}
.comments-form { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--st-space-4); min-width: 0; }
.comments-form > * { margin: 0; }
.comments-card > .comments-form { margin: var(--st-space-4) 0 var(--st-space-4) var(--st-space-32); }
.comments-box {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--st-space-6);
  padding: var(--st-space-6) var(--st-space-6) var(--st-space-6) var(--st-space-12);
  border-radius: var(--st-radius-md);
  background: var(--st-color-panel);
  box-shadow: inset 0 0 0 1px var(--st-color-line-strong);
}
.comments-box:focus-within { box-shadow: inset 0 0 0 1px var(--st-color-accent); }
.comments-about {
  display: flex;
  flex: 0 0 100%;
  align-items: center;
  gap: var(--st-space-4);
  min-width: 0;
  margin: 0;
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-xs);
}
.comments-about-name { min-width: 0; overflow-wrap: anywhere; color: var(--st-color-ink); }
.comments-about > .k-icon-btn { width: var(--st-size-target); height: var(--st-size-target); }
textarea.comments-field {
  flex: 1 1 0;
  field-sizing: content;
  min-width: 0;
  min-height: 28px;
  max-height: 33vh;
  padding: var(--st-space-4) 0;
  border: 0;
  outline: none;
  background: none;
  color: var(--st-color-ink);
  font: inherit;
  line-height: 20px;
  resize: none;
}
textarea.comments-field::placeholder { color: var(--st-color-ink-mid); opacity: 1; }
.comments-box > .comments-cancel { width: 28px; height: 28px; }
.comments-box > .comments-send { width: 28px; height: 28px; }
/* The arrow stays copper, only dimmed, under the pointer too. */
.comments-box > .comments-send:disabled:hover {
  background: var(--st-color-accent);
  color: var(--st-color-on-accent);
}
.comments-failed { color: var(--st-color-fix); font-size: var(--st-font-size-xs); }
/* Empty, it takes no room and is still there to be heard when it gets its words. */
.comments-failed:empty { position: absolute; }
/* The menu, placed by the script; taller than the window, it scrolls. */
.comments-menu {
  position: fixed;
  inset: auto;
  top: 0;
  left: 0;
  width: max-content;
  max-width: calc(100vw - var(--st-space-16));
  max-height: calc(100vh - var(--st-space-16));
  margin: 0;
  border: 0;
  overflow-y: auto;
}
.comments-menu .k-icon, .comments-menu-gap { flex: none; width: 15px; height: 15px; color: var(--st-color-ink-mid); }
/* The threads of one element, over its numbers, with the field for one more. */
.comments-cloud {
  position: fixed;
  inset: auto;
  box-sizing: border-box;
  width: 316px;
  max-width: calc(100vw - var(--st-space-16));
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: var(--st-radius-lg);
}
/* It takes the focus by script and is no control: no ring round all of it. */
.comments-cloud:focus-visible { outline: none; }
.comments-cloud .comments-list { max-height: min(300px, calc(100vh - 160px)); overflow-y: auto; }
.comments-cloud .comments-card { padding: var(--st-space-12) var(--st-space-14) var(--st-space-4); }
.comments-cloud > .comments-form { padding: var(--st-space-10) var(--st-space-12) var(--st-space-12); }
.comments-cloud > .comments-form > .comments-box { background: transparent; }
`;
