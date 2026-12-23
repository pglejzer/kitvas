// The Drafts pane's search (markup: `src/studio/pages/editor/drafts-pane.ts`). Typing hides the
// rows whose `data-search` words (title, slug, kit) do not hold the typed words, a group with them
// when none of its rows is left, and shows one line when no row is. It works in Preview and Edit
// alike, so it lives here and not in the editor. Without the script the field does nothing and
// every row shows.

import { matches } from '../start/search.ts';

/** Which rows and groups stay for `query`, and whether the no-match line shows. */
export function rowsShown(
  query: string,
  words: readonly (readonly string[])[],
): { shown: boolean[][]; groups: boolean[]; none: boolean } {
  const shown = words.map((group) => group.map((one) => matches(query, one)));
  const groups = shown.map((group) => group.some(Boolean));
  return { shown, groups, none: !groups.some(Boolean) };
}

export function mountDrafts(main: HTMLElement): void {
  const field = main.querySelector<HTMLInputElement>('[data-drafts-search]');
  const empty = main.querySelector<HTMLElement>('[data-drafts-empty]');
  if (!field || !empty) return;
  const groups = [...main.querySelectorAll<HTMLElement>('.drafts-group')].map((group) => ({
    group,
    rows: [...group.querySelectorAll<HTMLElement>('.drafts-list > li')],
  }));
  const apply = (): void => {
    const state = rowsShown(
      field.value,
      groups.map(({ rows }) => rows.map((row) => row.dataset.search ?? '')),
    );
    groups.forEach(({ group, rows }, at) => {
      group.hidden = !state.groups[at];
      rows.forEach((row, index) => {
        row.hidden = !state.shown[at]?.[index];
      });
    });
    empty.hidden = !state.none;
  };
  field.addEventListener('input', apply);
}
