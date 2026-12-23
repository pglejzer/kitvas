// The Screens pane: the flow and Play under the head, a row per screen with its picture, addresses
// and marks, the open screen's form, then the addresses with no screen and "Add a screen". Studio
// tokens only (`--st-*`); markup: `client/studio/edit/screens/`.

export const SKIN_EDITOR_SCREENS = `
.screens-head { flex: none; display: grid; gap: var(--st-space-8); padding-bottom: var(--st-space-8); }
.screens-head > .k-head { min-height: 0; justify-content: flex-start; }
.screens-flow { display: flex; gap: var(--st-space-6); min-width: 0; }
.screens-flow > .k-select { flex: 1 1 0; min-width: 0; }
.screens-flow > .k-btn { flex: none; }
.screens-scroll { padding: 0 0 var(--st-space-12); }
.screens-list, .screens-leads, .screens-missing { margin: 0; padding: 0; list-style: none; }
.screens-list, .screens-missing { padding: 0 var(--st-space-6); }
.screens-item { display: flex; align-items: center; gap: var(--st-space-4); }
.screens-row {
  display: flex;
  flex: 1 1 0;
  align-items: center;
  gap: var(--st-space-8);
  min-width: 0;
  padding: var(--st-space-6);
  border-radius: var(--st-radius-sm);
  color: var(--st-color-ink-mid);
  text-decoration: none;
}
.screens-row:hover { background: var(--st-color-raised); color: var(--st-color-ink); }
.screens-row:focus-visible { outline-offset: -2px; }
.screens-row[aria-current="page"] { background: var(--st-color-accent-soft); color: var(--st-color-ink); }
.screens-row[aria-current="page"] .screens-name { font-weight: var(--st-font-weight-bold); }
.screens-pic {
  flex: none;
  width: calc(2 * var(--st-size-row));
  aspect-ratio: 16 / 11;
  overflow: hidden;
  border: 1px solid var(--st-color-line);
  border-radius: var(--st-radius-sm);
}
.screens-pic > img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; }
.screens-text { display: grid; gap: var(--st-space-2); min-width: 0; }
.screens-name, .screens-line-note { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.screens-line-note { font-size: var(--st-font-size-xs); }
.screens-chips { display: flex; flex-wrap: wrap; gap: var(--st-space-4); }
.screens-chips:empty { display: none; }
.screens-chips > .k-chip { white-space: normal; }
.screens-form {
  display: grid;
  gap: var(--st-space-6);
  margin: var(--st-space-4) var(--st-space-6) var(--st-space-10);
  padding: var(--st-space-8);
  border: 1px solid var(--st-color-line);
  border-radius: var(--st-radius-sm);
}
.screens-address { display: flex; flex-wrap: wrap; align-items: center; gap: var(--st-space-4); }
.screens-address > .screens-field { flex: 1 1 8ch; min-width: 0; }
/* Under the line of the field and its Remove: why the address was refused, then its state. */
.screens-address > .screens-error, .screens-address > .k-select { order: 1; }
.screens-address > .k-select { flex-basis: 100%; min-width: 0; }
.screens-error { flex-basis: 100%; margin: 0; overflow-wrap: anywhere; }
.screens-acts { display: flex; flex-wrap: wrap; gap: var(--st-space-4); }
.screens-form > h4, .screens-form > p { margin: 0; }
.screens-leads { display: grid; gap: var(--st-space-4); }
.screens-leads > li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--st-space-8); min-height: var(--st-size-target); }
.screens-leads a { color: var(--st-color-ink); overflow-wrap: anywhere; }
.screens-title {
  margin: 0;
  padding: var(--st-space-16) var(--st-space-12) var(--st-space-6);
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-sm);
  font-weight: var(--st-font-weight-medium);
}
.screens-add, .screens-scroll > .screens-new { display: grid; gap: var(--st-space-8); padding: 0 var(--st-space-12); }
.screens-missing > li { display: grid; overflow-wrap: anywhere; }
.screens-missing .screens-text { flex: 1 1 0; padding: var(--st-space-6); }
.screens-missing > li > :not(.screens-item) { width: auto; margin: 0 var(--st-space-6) var(--st-space-6); }
.screens-new { display: grid; gap: var(--st-space-6); }
.screens-scroll .k-empty .screens-new { justify-self: stretch; }`;
