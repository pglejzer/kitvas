// A detached copy (`insertElement` with `detached`): a copy of one drawn copy of an element, a part
// of a list row, whose places that read a name the target cannot bind are written as the values
// that copy had (`domain/carry/literals.ts`). The original is found by its id in the file the copy
// came from, the values by the ids of its elements inside it.

import type { Recorded } from '../../../shared/index.ts';
import { literalize, type PlaceRead } from '../../domain/carry/literals.ts';
import { type EditOp, fileOfId } from '../../domain/ops.ts';
import { elementSpan } from '../../domain/structure/subtree.ts';
import type { Span } from '../../domain/types.ts';
import { kitOf, locate, type Stop, type Work } from '../request-state.ts';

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
 * The text of the file `op.from` with the original's subtree literalized, its span there and its
 * source, and the literals written. The original must be in `op.from` and be `op.source`.
 */
export async function detach(
  work: Work,
  op: Insert,
  detached: NonNullable<Insert['detached']>,
  drawnWith: readonly string[],
): Promise<{ text: string; span: Span; source: string; replaced: Recorded[] } | Stop> {
  const original = await locate(work, detached.of);
  if (!('at' in original)) return original;
  const span = elementSpan(original.text, original.at);
  const source = span === null ? null : original.text.slice(span.start, span.end);
  if (span === null || original.file !== op.from || source !== op.source) {
    return { refused: 'not-found' };
  }
  // Only an element of the original's file is looked for: the rest cannot be in its subtree.
  const reads = (await placedReads(work, original.file, detached.reads)).filter(
    (read) => span.start <= read.at && read.at < span.end,
  );
  const { text } = original;
  return literalize({ text, span, reads, path: op.path, kitNames: kitOf(work).names, drawnWith });
}
