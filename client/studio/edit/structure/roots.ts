// The page's roots (ADR 0104): the elements the page's components return, read from the structure
// (`returned`), never taken as a file's first element or spelled from a section's name. Select
// all, an insert and a paste with nothing selected ask here. Pure over the store's state.

import type {
  Structure,
  StructureEntry,
} from '../../../../src/studio/api/edit/structure-schemas.ts';
import type { TreeNode } from '../../../channel/edit-protocol.ts';
import { thingOfId } from '../board/board-ops.ts';

/**
 * The roots the page's components return, in page order: no thing's, and of those the ones the
 * frame draws (a section may return one a state, and draws one). A tree that holds none of them
 * says nothing about the page (no card of the page has told it yet): then every one of them.
 */
export function drawnRoots(state: {
  structure: Structure | null;
  tree: readonly TreeNode[];
}): StructureEntry[] {
  const { structure, tree } = state;
  if (structure === null) return [];
  const roots = structure.elements.filter(
    (entry) => entry.returned === true && thingOfId(entry.id) === null,
  );
  const inTree = new Set(tree.map((node) => node.id));
  const drawn = roots.filter((entry) => inTree.has(entry.id));
  return drawn.length > 0 ? drawn : roots;
}
