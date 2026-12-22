// Drafts, the first pane of the left panel: a heading with the count and a search field over the
// drafts grouped by time, one row each: the small picture, the title and the line about it; the
// open one marked as a selected layer is. Markup: `pages/editor/drafts-pane.ts`. Studio tokens
// only (`--st-*`).

export const SKIN_EDITOR_DRAFTS = `
.drafts-head { flex: none; display: grid; gap: var(--st-space-8); padding-bottom: var(--st-space-8); }
.drafts-head > .k-head { min-height: 0; }
.drafts-group > h3 {
  margin: 0;
  padding: var(--st-space-8) var(--st-space-12) var(--st-space-2);
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-sm);
  font-weight: var(--st-font-weight-medium);
}
.drafts-list { margin: 0; padding: 0 var(--st-space-6) var(--st-space-8); list-style: none; }
.drafts-row {
  display: flex;
  align-items: center;
  gap: var(--st-space-8);
  padding: var(--st-space-6);
  border-radius: var(--st-radius-sm);
  color: var(--st-color-ink-mid);
  text-decoration: none;
}
.drafts-row:hover { background: var(--st-color-raised); color: var(--st-color-ink); }
.drafts-row:focus-visible { outline-offset: -2px; }
.drafts-row[aria-current="page"] { background: var(--st-color-accent-soft); color: var(--st-color-ink); }
.drafts-row[aria-current="page"] .drafts-name { font-weight: var(--st-font-weight-bold); }
/* The top of the draft's page, with a thin edge so a white page shows on a white panel. */
.drafts-pic {
  flex: none;
  width: calc(2 * var(--st-size-row));
  aspect-ratio: 16 / 11;
  overflow: hidden;
  border: 1px solid var(--st-color-line);
  border-radius: var(--st-radius-sm);
}
.drafts-pic > img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }
.drafts-text { display: grid; min-width: 0; }
.drafts-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.drafts-none { margin: 0; padding: var(--st-space-8) var(--st-space-12); }`;
