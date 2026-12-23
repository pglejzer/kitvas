// The comments panel, on the host's draft page (a pane of the left rail, from 220 px) and on the
// guest's page (a column, or a sheet on a phone): the head, one \`.k-card\` per comment with its
// replies, and the composer at the foot. Studio tokens only (\`--st-*\`).

export const SKIN_EDITOR_COMMENTS = `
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
/* The panel keeps its own place when the list changes, by one correction of the scroll. */
.comments-scroll { flex: 1; min-height: 0; padding-bottom: var(--st-space-12); overflow-anchor: none; }
.comments-none { margin: 0; }
.comments-entry { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--st-space-4); min-width: 0; }
.comments-line { display: flex; align-items: flex-start; gap: var(--st-space-6); min-width: 0; }
.comments-facts {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--st-space-6);
  min-width: 0;
  min-height: var(--st-size-target);
}
.comments-who { display: flex; align-items: center; gap: var(--st-space-6); min-width: 0; max-width: 100%; }
.comments-name {
  min-width: 0;
  overflow: hidden;
  color: var(--st-color-ink);
  font-weight: var(--st-font-weight-medium);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.comments-time, .comments-edited { white-space: nowrap; }
.comments-tools { display: flex; flex: none; align-items: center; }
.comments-tools > .k-icon-btn, .comments-sign { width: var(--st-size-target); height: var(--st-size-target); }
.comments-sign { display: inline-grid; place-items: center; color: var(--st-color-good); }
/* Clipped to its box: marks piled on one letter would draw over the cards above. */
.comments-text { margin: 0; overflow: clip; overflow-wrap: anywhere; white-space: pre-wrap; }
/* A done comment stays where it is, quieter. */
.comments-card[data-done] .comments-text, .comments-card[data-done] .comments-name { color: var(--st-color-ink-mid); }
.comments-replies { display: grid; gap: var(--st-space-6); margin: 0; padding: 0; list-style: none; }
.comments-reply { padding: var(--st-space-8) 0 0 var(--st-space-10); border-left: 2px solid var(--st-color-line-strong); }
.comments-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--st-space-2);
  min-width: 0;
  margin-left: calc(-1 * var(--st-space-8));
}
.comments-place, .comments-where { min-width: 0; max-width: 100%; margin-left: auto; }
.comments-where { padding: 0 var(--st-space-8); }
/* The shared rules fill a pressed button like a hovered one: a step more, so it still answers. */
.comments-thumb[aria-pressed="true"]:hover, .comments-done[aria-pressed="true"]:hover {
  background: var(--st-color-raised-strong);
}
.comments-composer {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--st-space-6);
  padding: var(--st-space-12) var(--st-space-16) var(--st-space-14);
  border-top: 1px solid var(--st-color-line);
  background: var(--st-color-panel);
}
.comments-target {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--st-space-4);
  min-width: 0;
  margin: 0;
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-xs);
}
.comments-target-name { min-width: 0; overflow-wrap: anywhere; color: var(--st-color-ink); }
.comments-form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--st-space-6); min-width: 0; }
.comments-form > * { grid-column: 1 / -1; margin: 0; }
textarea.comments-field {
  field-sizing: content;
  min-height: var(--st-space-32);
  max-height: 33vh;
  padding-top: var(--st-space-6);
  padding-bottom: var(--st-space-6);
  resize: none;
}
.comments-actions { display: flex; align-items: flex-end; justify-content: flex-end; gap: var(--st-space-6); }
.comments-actions > * { min-height: var(--st-space-32); }
/* The composer's field and Send are one line. */
.comments-composer .comments-field { grid-row: 1; grid-column: 1; }
.comments-composer .comments-actions { grid-row: 1; grid-column: 2; }
.comments-failed { color: var(--st-color-fix); font-size: var(--st-font-size-xs); }
/* Empty, it takes no room and is still there to be heard when it gets its words. */
.comments-failed:empty { position: absolute; }
/* The one menu, placed by the script beside the button that opened it. */
.comments-menu {
  position: fixed;
  inset: auto;
  top: var(--comments-menu-top, 0);
  right: var(--comments-menu-right, 0);
  margin: 0;
  border: 0;
}
`;
