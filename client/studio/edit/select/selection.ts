// Selection rules of the editor, pure over plain data (plan 13, task F).

import type { TreeNode } from '../../../channel/edit-protocol.ts';
import { thingOfId } from '../board/board-ops.ts';

/**
 * A click replaces the selection; with the add modifier (Shift, Ctrl or Cmd: `add`) it adds the
 * element, or removes it when it is selected already. A click outside clears, unless with it.
 */
export function nextSelection(
  current: string[],
  pick: { id: string | null; add: boolean },
): string[] {
  if (pick.id === null) return pick.add ? current : [];
  if (!pick.add) return [pick.id];
  return current.includes(pick.id) ? current.filter((id) => id !== pick.id) : [...current, pick.id];
}

/** The id of the node's parent; `null` at the top or for an unknown id. */
export function parentOf(tree: TreeNode[], id: string): string | null {
  return tree.find((node) => node.id === id)?.parent ?? null;
}

/** The first child in document order; `null` when the node has none. */
export function firstChildOf(tree: TreeNode[], id: string): string | null {
  return tree.find((node) => node.parent === id)?.id ?? null;
}

/** The nodes of the page: those of no thing of the board. The Layers pane lists these. */
export const pageNodes = (tree: TreeNode[]): TreeNode[] =>
  tree.filter((node) => thingOfId(node.id) === null);

/**
 * The tree after a frame told what it draws. A frame draws one document, the page or one thing of
 * the board alone (`thing`), so its nodes take the place of that document's and the other's stay:
 * the page's first, then those of the thing whose frame is the edit card (`edited`).
 */
export function mergeTree(
  tree: TreeNode[],
  nodes: TreeNode[],
  thing: string | null,
  edited: string | null,
): TreeNode[] {
  if (thing !== null) return [...pageNodes(tree), ...nodes];
  return edited === null
    ? nodes
    : [...nodes, ...tree.filter((node) => thingOfId(node.id) === edited)];
}

/**
 * The element that stands for `id` now: itself while it is `present`, else the nearest element
 * around it that is. An id is a path, so no tree of before is needed. `null`: its section left too.
 */
export function standInOf(id: string, present: (id: string) => boolean): string | null {
  for (let at = id; ; at = at.slice(0, at.lastIndexOf('/'))) {
    if (present(at)) return at;
    // The `/` before the `:` is the file's, not a step of the path.
    if (at.lastIndexOf('/') <= at.indexOf(':')) return null;
  }
}

/**
 * `selection` less the elements that are not `present`; with `around` (an AI tool took them) the
 * elements around them stand for them instead. The same array when all are present.
 */
export function stillIn(
  selection: string[],
  present: (id: string) => boolean,
  around: boolean,
): string[] {
  if (selection.every(present)) return selection;
  if (!around) return selection.filter(present);
  return [...new Set(selection.flatMap((id) => standInOf(id, present) ?? []))];
}

/**
 * The selection after a frame told its tree. An element of that frame's document the tree does
 * not hold is gone after a build and leaves (`stillIn`); an element of another document is not
 * this frame's to drop. A frame that drew nothing drops nothing.
 */
export function keptSelection(
  selection: string[],
  nodes: TreeNode[],
  thing: string | null,
  around = false,
): string[] {
  if (nodes.length === 0) return selection;
  const known = new Set(nodes.map((node) => node.id));
  return stillIn(selection, (id) => thingOfId(id) !== thing || known.has(id), around);
}

/** The tag part of an id: the last path segment after the file stem (`a/B:section/Stack` → `Stack`). */
export function tagOfId(id: string): string {
  const path = id.includes(':') ? id.slice(id.indexOf(':') + 1) : id;
  // `Card.2` is the second Card; `Card.Header` is a part and keeps its name.
  return path.slice(path.lastIndexOf('/') + 1).replace(/\.\d+$/, '');
}

/**
 * The nodes whose name or tag contains the query (case-insensitive), plus their ancestors so the
 * tree still reads. An empty query keeps everything.
 */
export function filterTree(tree: TreeNode[], query: string): TreeNode[] {
  const needle = query.trim().toLowerCase();
  if (needle === '') return tree;
  const byId = new Map(tree.map((node) => [node.id, node]));
  const keep = new Set<string>();
  for (const node of tree) {
    const hit =
      node.name.toLowerCase().includes(needle) ||
      tagOfId(node.id).toLowerCase().includes(needle) ||
      (node.cls ?? '').toLowerCase().includes(needle);
    if (!hit) continue;
    let at: TreeNode | undefined = node;
    while (at && !keep.has(at.id)) {
      keep.add(at.id);
      at = at.parent === null ? undefined : byId.get(at.parent);
    }
  }
  return tree.filter((node) => keep.has(node.id));
}
