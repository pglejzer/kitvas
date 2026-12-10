// Drafts, the first pane of the left panel: a heading with the count and a search field over one
// row per draft, drawn as the Layers rows are; the open one marked as a selected layer is.
// Markup: `pages/editor/drafts-pane.ts`. Studio tokens only (`--st-*`).

export const SKIN_EDITOR_DRAFTS = `
.drafts-head { flex: none; display: grid; gap: var(--st-space-8); padding-bottom: var(--st-space-8); }
.drafts-head > .k-head { min-height: 0; }
.drafts-list { margin: 0; padding: 0 var(--st-space-6) var(--st-space-8); list-style: none; }
.drafts-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--st-space-8);
  min-height: var(--st-size-row);
  padding: 0 var(--st-space-6);
  border-radius: var(--st-radius-sm);
  color: var(--st-color-ink-mid);
  text-decoration: none;
}
.drafts-row:hover { background: var(--st-color-raised); color: var(--st-color-ink); }
.drafts-row:focus-visible { outline-offset: -2px; }
.drafts-row[aria-current="page"] { background: var(--st-color-accent-soft); color: var(--st-color-ink); }
.drafts-row[aria-current="page"] .drafts-name { font-weight: var(--st-font-weight-bold); }
.drafts-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.drafts-row > .k-meta { flex: none; }
.drafts-none { margin: 0; padding: var(--st-space-8) var(--st-space-12); }`;
