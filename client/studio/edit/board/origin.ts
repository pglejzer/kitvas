// Put back of a detached copy (a part of a list row carried onto the board): the thing's element
// goes over the one it was copied from, each literal still as it was written gets its expression
// back (the server does that, `restore`), and the thing leaves the board. One request, one step.

import type { EditOp } from '../../../../src/edit/index.ts';
import type { Thing } from '../../../../src/shared/values/board.ts';
import type { Structure } from '../../../../src/studio/api/edit/structure-schemas.ts';

/** Whether the element a detached copy was taken from is gone from the page. */
export function originGone(thing: Thing, structure: Structure): boolean {
  const id = thing.origin?.id;
  return id !== undefined && !structure.elements.some((element) => element.id === id);
}

/** The ops of Put back for a detached copy whose element's source is `source`; none without an origin. */
export function putBackOrigin(thing: Thing, source: string): EditOp[] {
  const { origin } = thing;
  if (origin === undefined) return [];
  return [
    { op: 'replaceElement', id: origin.id, source, restore: origin.reads },
    { op: 'removeThing', name: thing.name },
  ];
}
