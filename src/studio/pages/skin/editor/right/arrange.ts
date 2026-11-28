// The properties panel's row for several things on the board (plan 31, part A): align, distribute
// and Tidy up (`client/studio/edit/props/panel/arrange-row.ts`). Studio tokens only (`--st-*`),
// the panel's own buttons.

export const SKIN_EDITOR_ARRANGE = `
.props-arrange { display: grid; gap: var(--st-space-6); min-width: 0; }
.props-arrange-title { margin: 0; color: var(--st-color-ink-mid); font-size: var(--st-font-size-sm); }
.props-arrange-acts { display: flex; flex-wrap: wrap; gap: var(--st-space-4); }
`;
