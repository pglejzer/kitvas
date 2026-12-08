// "This item" on a part of a row component that a list of another file draws (ADR 0072, the key
// from the page). No list stands around the part in its own file, so the inspect says
// `not-list-item`; the frame then tells the row of the copy picked (`askRow`) and the element is
// read again with it, so its own class is named by that row.

import type { Inspect } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import { type Answer, inspect as readInspect } from '../../api.ts';
import type { EditorContext } from '../../context.ts';
import { askRow } from '../../select/row-read.ts';
import { partOf } from '../../structure/list-parts.ts';
import { type ItemTarget, refusedScope } from '../context/scope.ts';

/** The answer read again with the row the frame told; any other answer as it is. */
export async function withRow(
  ctx: Pick<EditorContext, 'bridge' | 'slug' | 'store'>,
  target: ItemTarget | null,
  answer: Answer<Inspect>,
): Promise<Answer<Inspect>> {
  if (target === null || !answer.ok || refusedScope(answer.body) !== 'not-list-item') return answer;
  const { id } = answer.body;
  // Only a part the page draws more than once with no list around it in its file.
  if (partOf(ctx.store.get(), id)?.elsewhere !== true) return answer;
  const row = await askRow(ctx.bridge, id, target.item);
  return row === null ? answer : readInspect(ctx.slug, id, target.path, 'item', row);
}
