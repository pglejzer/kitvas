// What the context menu selects: pure rules of `menu.ts`, kept apart so the menu's own file stays
// short.

import { type Chosen, copiesOf, pickSelection, refOf, sameCopy, settle } from '../select/copies.ts';

/** The ids the menu acts on: a right click on an element outside the selection selects it first. */
export function selectionFor(selection: readonly string[], id: string | null): string[] {
  if (id === null || selection.includes(id)) return [...selection];
  return [id];
}

/**
 * The selection a right click leaves. A click on a copy that is chosen already changes nothing; on
 * another copy it selects that one copy as a plain left click would; on no copy it is
 * `selectionFor`, and the copies of ids that left the selection go.
 */
export function menuSelection(
  current: Chosen,
  id: string | null,
  at: { item?: number | undefined; path?: readonly number[] | undefined },
): Chosen {
  if (id !== null && (at.item !== undefined || at.path !== undefined)) {
    const ref = refOf(id, at);
    const chosen =
      current.selection.includes(id) &&
      copiesOf(current.copies, id).some((copy) => sameCopy(copy, ref));
    return chosen ? current : pickSelection(current, { id, add: false, ...at });
  }
  const selection = selectionFor(current.selection, id);
  const same =
    selection.length === current.selection.length &&
    selection.every((one, index) => one === current.selection[index]);
  return same ? current : { selection, copies: settle(selection, current.copies).copies };
}
