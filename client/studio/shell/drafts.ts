// The Drafts pane's search (markup: `src/studio/pages/editor/drafts-pane.ts`). Typing hides the
// rows whose title and slug (their `data-search` words) do not hold the typed words, and shows one
// line when none is left. It works in Preview and Edit alike, so it lives here and not in the
// editor. Without the script the field does nothing and every row shows.

import { matches } from '../start/search.ts';

/** Which rows stay for `query`, and whether the no-match line shows. */
export function rowsShown(
  query: string,
  words: readonly string[],
): { shown: boolean[]; none: boolean } {
  const shown = words.map((one) => matches(query, one));
  return { shown, none: !shown.some(Boolean) };
}

export function mountDrafts(main: HTMLElement): void {
  const field = main.querySelector<HTMLInputElement>('[data-drafts-search]');
  const empty = main.querySelector<HTMLElement>('[data-drafts-empty]');
  if (!field || !empty) return;
  const rows = [...main.querySelectorAll<HTMLElement>('.drafts-list > li')];
  const apply = (): void => {
    const { shown, none } = rowsShown(
      field.value,
      rows.map((row) => row.dataset.search ?? ''),
    );
    rows.forEach((row, at) => {
      row.hidden = !shown[at];
    });
    empty.hidden = !none;
  };
  field.addEventListener('input', apply);
}
