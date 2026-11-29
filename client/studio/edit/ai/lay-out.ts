// Claude's variants laid out as real code beside the page (plan 31, CC3): per variant a thing with
// a copy of the element in it, then the variant's changes on the copy's ids. Pure functions; the
// second request is built by `buildVariant` against the copies once the first request's `created`
// names them. The server makes each inverse.

import type { EditOp } from '../../../../src/edit/index.ts';
import type { Variant } from '../../../../src/studio/api/requests/request-schemas.ts';
import type { Point } from '../../canvas/zoom.ts';
import { addThingOp, COPY_GAP, freshRoot, newThing } from '../board/board-ops.ts';

/**
 * The id on the copy of `id`, an element of the original: the root to the root, a descendant by the
 * rest of its path; anything else is `null`.
 */
export function copyIdOf(origRoot: string, copyRoot: string, id: string): string | null {
  if (id === origRoot) return copyRoot;
  return id.startsWith(`${origRoot}/`) ? `${copyRoot}${id.slice(origRoot.length)}` : null;
}

/** The variant with every change on the copy's ids; `null` when a change names an element outside the subtree. */
export function variantOnCopy(
  variant: Variant,
  origRoot: string,
  copyRoot: string,
): Variant | null {
  const changes: Variant['changes'] = [];
  for (const change of variant.changes) {
    const id = copyIdOf(origRoot, copyRoot, change.id);
    if (id === null) return null;
    changes.push({ ...change, id });
  }
  return { ...variant, changes };
}

/** Where the row starts: right of the cards, at the element's top (`top`, a place y) when it is known. */
export const rowAt = (start: Point, top: number | null): Point =>
  top === null ? start : { x: start.x, y: top };

/**
 * Per variant an `addThing` marked with the request and its index, and an `insertElement` of the
 * element's source with the file it came from (its class rules come along). The things lie in a
 * row from `at`, each as far right as the one before ends and a gap.
 */
export function layOutOps(
  element: { id: string; source: string; file: string },
  variants: readonly Variant[],
  at: Point,
  card: number,
  taken: readonly string[],
  request: string,
): EditOp[] {
  const names = [...taken];
  let x = at.x;
  return variants.flatMap((_, index): EditOp[] => {
    const thing = newThing('Variant', names, { x, y: at.y }, card);
    names.push(thing.name);
    x += thing.box + COPY_GAP;
    return [
      addThingOp({ ...thing, variant: { request, index } }),
      {
        op: 'insertElement',
        anchor: freshRoot(thing.name),
        place: 'first',
        source: element.source,
        from: element.file,
      },
    ];
  });
}
