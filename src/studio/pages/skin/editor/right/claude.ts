// The Chat tab: the status, the talk and the composer. Studio tokens only (`--st-*`); shared classes
// are `../` (`k-`): `.k-card` for every card (with the accent ring `data-on` for the chosen
// variant), `.k-card-meta`, `.k-field`, `.k-btn`.
//
// The status and the composer stay in view; the talk scrolls between them, the newest message at
// its end. A message is a card with what the person said; the tool's side is plain text under it,
// and its variants are cards of their own, never inside another. No avatar, no sparkle: the words
// say who did what.

export const SKIN_EDITOR_CLAUDE = `
.claude-status {
  display: grid;
  flex: none;
  gap: var(--st-space-2);
  padding: var(--st-space-10) var(--st-space-14);
  border-bottom: 1px solid var(--st-color-line);
}
.claude-status-line {
  display: flex;
  align-items: center;
  gap: var(--st-space-8);
  /* As tall as its button, so nothing moves when "Clear chat" shows or goes. */
  min-height: var(--st-size-target);
  font-weight: var(--st-font-weight-medium);
}
.claude-status-line > .k-btn { margin-left: auto; }
.claude-status-under { color: var(--st-color-ink-mid); font-size: var(--st-font-size-sm); }
.claude-list { padding: var(--st-space-12) 0; }
.claude-empty { padding: 0 var(--st-space-14); color: var(--st-color-ink-mid); }
.claude-requests { display: grid; gap: var(--st-space-16); margin: 0; padding: 0; list-style: none; }
.claude-request { display: grid; gap: var(--st-space-8); min-width: 0; }
/* What the person said: the elements and when, the words, the pictures. */
.claude-said-first { justify-content: space-between; }
.claude-said-about { display: inline-flex; align-items: center; gap: var(--st-space-6); min-width: 0; }
.claude-said-about > .k-icon, .claude-said-time { flex: none; }
.claude-words, .claude-answer { overflow-wrap: anywhere; white-space: pre-line; }
.claude-pictures { display: flex; flex-wrap: wrap; gap: var(--st-space-6); margin: 0; padding: 0; list-style: none; }
.claude-picture {
  display: grid;
  position: relative;
  place-items: center;
  width: 64px;
  height: 64px;
  overflow: hidden;
  border-radius: var(--st-radius-sm);
  box-shadow: inset 0 0 0 1px var(--st-color-line-strong);
}
.claude-picture > img { width: 100%; height: 100%; object-fit: cover; }
.claude-picture-name { max-width: 100%; padding: 0 var(--st-space-4); font-size: var(--st-font-size-xs); }
.claude-picture > .k-icon-btn {
  position: absolute;
  top: 0;
  right: 0;
  width: var(--st-size-target);
  height: var(--st-size-target);
  background: var(--st-color-pop);
  color: var(--st-color-ink);
}
/* The tool's side: what it does or said, and what the person can do about it. */
.claude-reply { display: grid; gap: var(--st-space-6); min-width: 0; padding: 0 var(--st-space-14); }
.claude-now { display: flex; align-items: baseline; gap: var(--st-space-8); }
.claude-now > .k-dot { translate: 0 -2px; }
.claude-quiet { color: var(--st-color-ink-mid); font-size: var(--st-font-size-sm); overflow-wrap: anywhere; }
.claude-actions { display: flex; flex-wrap: wrap; gap: var(--st-space-6); }
/* A variant: chosen with a click, Enter or Space; pointing at it or focusing it previews it. */
.claude-variants { display: grid; gap: var(--st-space-8); margin: 0; padding: 0; list-style: none; }
.claude-variant { gap: var(--st-space-8); cursor: pointer; }
.claude-variant:focus-visible { outline: 2px solid var(--st-color-accent); outline-offset: 2px; }
.claude-variant[data-outdated] .claude-variant-label { color: var(--st-color-ink-mid); }
.claude-variant-head { display: flex; align-items: center; gap: var(--st-space-10); min-width: 0; }
.claude-variant-head > .k-meta { flex: none; margin-left: auto; }
.claude-num {
  display: grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: calc(var(--st-radius-sm) + 1px);
  background: var(--st-color-raised-strong);
  font-size: var(--st-font-size-xs);
  font-weight: var(--st-font-weight-bold);
}
.claude-variant[data-on] .claude-num { background: var(--st-color-accent); color: var(--st-color-on-accent); }
.claude-variant-title { display: grid; min-width: 0; }
.claude-variant-label { min-width: 0; font-weight: var(--st-font-weight-bold); overflow-wrap: anywhere; }
.claude-variant-state { color: var(--st-color-ink-mid); font-size: var(--st-font-size-xs); }
.claude-variant-state:empty { display: none; }
.claude-signs { display: flex; flex-wrap: wrap; gap: var(--st-space-4); }
.claude-variant-problem { font-size: var(--st-font-size-sm); overflow-wrap: anywhere; }
.claude-check:empty { display: none; }
.claude-check-line {
  display: flex;
  align-items: center;
  gap: var(--st-space-6);
  color: var(--st-color-ink-mid);
  font-size: var(--st-font-size-sm);
}
.claude-check-line[data-tone] { color: var(--st-color-ink); }
.claude-check-line > span:last-child { min-width: 0; overflow-wrap: anywhere; }
.claude-problems { display: grid; gap: var(--st-space-4); margin: 0; padding: 0; list-style: none; }
/* Under a message's variants: what Apply does, Discard and Apply. */
.claude-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--st-space-6);
  padding: 0 var(--st-space-14);
}
.claude-foot-note { margin-right: auto; }
/* The composer: what the message is about and the "Several agents" switch, its pictures, the field
   of 2 to 6 lines, and one row. */
.claude-composer {
  display: grid;
  flex: none;
  gap: var(--st-space-6);
  padding: var(--st-space-10) var(--st-space-12);
  border-top: 1px solid var(--st-color-line);
}
.claude-composer[data-over] { box-shadow: inset 0 0 0 2px var(--st-color-accent); }
.claude-compose-head { display: flex; align-items: center; gap: var(--st-space-8); min-width: 0; }
.claude-about { color: var(--st-color-ink-mid); font-size: var(--st-font-size-sm); }
/* At the line's end, also with nothing on its left; the words about the message are cut first. */
.claude-team {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: var(--st-space-6);
  min-height: var(--st-size-target);
  margin-left: auto;
  font-size: var(--st-font-size-sm);
  white-space: nowrap;
  cursor: pointer;
}
.claude-team > .k-switch:disabled { opacity: 0.45; cursor: default; }
textarea.claude-field {
  field-sizing: content;
  min-height: calc(2lh + 2 * var(--st-space-6));
  max-height: calc(6lh + 2 * var(--st-space-6));
  resize: none;
}
.claude-compose-row { display: flex; align-items: center; gap: var(--st-space-6); min-width: 0; }
.claude-compose-row > .k-btn-primary { flex: none; margin-left: auto; }
/* The picker of the model and the effort, here and in the ask bar. */
.claude-pick { display: inline-flex; min-width: 0; }
.claude-pick-button { min-width: 0; }
.claude-pick-button > .k-icon { flex: none; }
.claude-pick-list .k-menu-item > .k-icon { margin-left: auto; }
.claude-pick-list .k-menu-item[aria-checked="false"] > .k-icon { visibility: hidden; }
@media (prefers-reduced-motion: no-preference) {
  .claude-num { transition: background var(--st-motion-fast) var(--st-ease-out); }
}
`;
