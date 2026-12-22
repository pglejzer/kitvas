// How the agents work, under a message of the Chat tab: the head line with the button that unfolds
// it, and one list of agents, each with its track and log. Studio tokens only; an agent's colour is
// `--tone`, set on its node, and no text wears it. No card of its own: the message's side is plain
// text. The head's button and the list are pulled out by their padding, so their text lines up with
// the chat's.

export const SKIN_EDITOR_WORK = `
.claude-work { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--st-space-8); }
.claude-work [hidden] { display: none; }
.claude-work-head { display: flex; align-items: center; gap: var(--st-space-8); min-width: 0; }
.claude-work-toggle { margin-left: calc(-1 * var(--st-space-8)); }
.claude-work-toggle[aria-expanded="true"] { background: none; }
.claude-work-toggle[aria-expanded="true"]:hover { background: var(--st-color-raised); }
.claude-work-toggle[aria-expanded="false"] > .k-icon, .claude-work-row[aria-expanded="false"] .k-icon { rotate: -90deg; }
.claude-work-body { display: grid; grid-template-columns: minmax(0, 1fr); }
.claude-work-agents, .claude-work-log { margin: 0; padding: 0; list-style: none; }
.claude-work-agents { margin-inline: calc(-1 * var(--st-space-8)); }
.claude-work-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  column-gap: var(--st-space-8);
  row-gap: var(--st-space-2);
  width: 100%;
  min-height: var(--st-size-target);
  padding: var(--st-space-8);
  border-radius: var(--st-radius-sm);
  text-align: left;
}
.claude-work-row:hover { background: var(--st-color-raised); }
.claude-work-row > .k-dot { background: var(--tone); }
.claude-work-name { display: flex; align-items: center; gap: var(--st-space-4); min-width: 0; }
.claude-work-name > .k-icon { width: 12px; height: 12px; color: var(--st-color-ink-mid); }
.claude-work-time { flex: none; margin-left: auto; white-space: nowrap; font-variant-numeric: tabular-nums; }
.claude-work-head > .claude-work-time, .claude-work-second { color: var(--st-color-ink-mid); font-size: var(--st-font-size-sm); }
.claude-work-second { grid-column: 2 / -1; display: flex; align-items: baseline; gap: var(--st-space-8); min-width: 0; }
.claude-work-track {
  grid-column: 2 / -1;
  position: relative;
  height: var(--st-space-2);
  margin-top: var(--st-space-4);
  border-radius: var(--st-radius-full);
  background: color-mix(in srgb, var(--st-color-line) 60%, transparent);
}
.claude-work-track > span {
  position: absolute;
  top: 0;
  bottom: 0;
  left: var(--from);
  width: var(--width);
  min-width: var(--st-space-2);
  border-radius: var(--st-radius-full);
  background: var(--tone);
}
.claude-work-log { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--st-space-6); padding: var(--st-space-4) var(--st-space-8) var(--st-space-8) calc(var(--st-space-14) + var(--st-space-8)); }
/* An agent alone has no row: its log stands under the head line with no indent. */
.claude-work-row[hidden] + .claude-work-log { padding: 0 var(--st-space-8); }
.claude-work-log p:empty, .claude-work-key:empty { display: none; }
.claude-work-key { color: var(--st-color-ink-mid); font-size: var(--st-font-size-sm); overflow-wrap: anywhere; }
@media (prefers-reduced-motion: no-preference) {
  .claude-work-toggle > .k-icon, .claude-work-row .k-icon { transition: rotate var(--st-motion-fast) var(--st-ease-out); }
}
`;
