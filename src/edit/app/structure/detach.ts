// A detached copy (`insertElement` with `of` and `detached`): a copy of one drawn copy of an
// element, a part of a list row, whose places that read a name the target cannot bind are written
// as the values that copy had (`domain/carry/literals.ts`). The original is the element `of` names,
// the values by the ids of its elements inside it.

import type { Recorded } from '../../../shared/index.ts';
import { literalize, type PlaceRead } from '../../domain/carry/literals.ts';
import { type EditOp, fileOfId } from '../../domain/ops.ts';
import type { Span } from '../../domain/types.ts';
import { type Found, kitOf, locate, type Stop, type Work } from '../request-state.ts';

type Insert = Extract<EditOp, { op: 'insertElement' }>;
/** A value of a drawn copy's place, by its element's id. */
export type Read = NonNullable<Insert['detached']>['reads'][number];

/** The `reads` of elements of `file`, each at the `<` its element has now; the rest left out. */
export async function placedReads(
  work: Work,
  file: string,
  reads: readonly Read[],
): Promise<PlaceRead[]> {
  const places = new Map<string, number | null>();
  const placed: PlaceRead[] = [];
  for (const read of reads) {
    if (fileOfId(read.id) !== file) continue;
    if (!places.has(read.id)) {
      const found = await locate(work, read.id);
      places.set(read.id, 'at' in found && found.file === file ? found.at : null);
    }
    const at = places.get(read.id);
    if (at !== undefined && at !== null) placed.push({ at, slot: read.slot, value: read.value });
  }
  return placed;
}

/**
 * The text of the original's file with its subtree literalized by `reads`, its span there and its
 * source, and the literals written.
 */
export async function detach(
  work: Work,
  original: Found & { span: Span },
  reads: readonly Read[],
  path: Insert['path'],
  drawnWith: readonly string[],
): Promise<{ text: string; span: Span; source: string; replaced: Recorded[] } | Stop> {
  const { text, span, file } = original;
  // Only an element of the original's file is looked for: the rest cannot be in its subtree.
  const inside = (await placedReads(work, file, reads)).filter(
    (read) => span.start <= read.at && read.at < span.end,
  );
  const kitNames = kitOf(work).names;
  return literalize({ text, span, reads: inside, path, kitNames, drawnWith });
}
