// What a press in the frame will do if the pointer moves on (ADRs 0059 and 0066), with no DOM:
// move elements, drag one list item, or draw a rectangle. `drag.ts` reads the page for it, and
// `session.ts` starts what it says once the pointer passed the threshold.

import type { FrameEntry } from '../../channel/structure-protocol.ts';

/**
 * A rendered copy as a pick names it: `item` when several elements carry the id, `path` when
 * the page can count it in the lists around it.
 */
export type Copy = { item?: number; path?: number[] };

/** The element a drag picks first, with its copy. */
export type Picked = { id: string } & Copy;

/**
 * What a press will do if the pointer moves on: move these elements, drag one list item, or draw
 * a rectangle. `pick`: the drag selects the pressed copy first. An item's `item` is its place
 * among the elements that carry `id`, `from` its path through the lists around it. `out`: past the
 * page a carry takes this selected element (as a copy), not the one dragged in the page.
 */
export type Press =
  | { kind: 'move'; ids: string[]; pick: Picked | null; out?: Picked }
  | { kind: 'item'; id: string; item: number; from: number[]; pick: Picked; out?: Picked }
  | { kind: 'rect'; out?: Picked };

export type PressInput = {
  /** The ids of the marked elements around the pressed point, the nearest first. */
  path: readonly string[];
  selection: readonly string[];
  /** A key that adds to the selection is held: Shift, Ctrl or Cmd. */
  add: boolean;
  movable(id: string): boolean;
  /** The root a `.map` callback returns, of a list the editor can write (`FrameEntry.item`). */
  item(id: string): boolean;
  /** The element a section returns. */
  section(id: string): boolean;
  /** The ids of the element's parent's children in document order, itself among them. */
  siblings(id: string): readonly string[];
  /** The copy of `id` that is in the path. */
  copy(id: string): Copy;
};

/** The element a section's own component returns; a local function's root is not one. */
export const isReturnedRoot = (entry: FrameEntry | undefined): boolean =>
  entry?.root === 'section' && entry.returned;

/** `null` for an item the page cannot count in its lists: it has no path to name. */
function itemPress(input: PressInput, id: string): Press | null {
  const copy = input.copy(id);
  if (copy.path === undefined) return null;
  // Picked also when it is selected: the pressed copy may be another one than the chosen one.
  return { kind: 'item', id, item: copy.item ?? 0, from: copy.path, pick: { id, ...copy } };
}

/**
 * The whole selection moves when it is a run of neighbouring siblings that can all move, in their
 * order; any other selection moves only the grabbed element.
 */
function runOf(input: PressInput, grabbed: string, chosen: ReadonlySet<string>): string[] {
  if (chosen.size === 1) return [grabbed];
  const row = input.siblings(grabbed);
  const at = [...chosen].map((id) => row.indexOf(id));
  const together =
    !at.includes(-1) &&
    Math.max(...at) - Math.min(...at) + 1 === at.length &&
    [...chosen].every(input.movable);
  return together ? row.filter((id) => chosen.has(id)) : [grabbed];
}

/**
 * What a press does, from the pressed element outwards:
 * 1. With Shift, Ctrl or Cmd it draws a rectangle that adds to the selection, wherever it starts.
 * 2. A selected element around the point is grabbed, also by one of its children: it drags as an
 *    item when it is a list item, else it moves (or the selected run does).
 * 3. Else the nearest element that can move is dragged, or the nearest list item, whichever
 *    comes first; the drag selects it.
 * 4. With none up to the section's root, it draws a rectangle.
 * An element that is a list item drags as an item at any depth, whatever else the structure says
 * of it. A part of an item's template that can move drags as an element.
 * A selected element that cannot move (and is no list item) is what a carry out of the page takes:
 * the press does what steps 3 and 4 say in the page, with it as `out`; when nothing in the page
 * can move, it moves itself, so it still reaches the board, except the element a section returns,
 * which stays a rectangle in the page.
 */
export function pressOf(input: PressInput): Press {
  const walked = walkOf(input);
  const grabbed = input.add ? undefined : input.path.find((id) => input.selection.includes(id));
  if (grabbed === undefined || input.movable(grabbed)) return walked;
  if (input.item(grabbed)) return walked;
  const out: Picked = { id: grabbed, ...input.copy(grabbed) };
  // The element a section returns stays a rectangle in the page, carried only past it; a press on
  // a part of it that can move drags that part, as before.
  if (input.section(grabbed)) return walked.kind === 'rect' ? { kind: 'rect', out } : walked;
  if (walked.kind !== 'rect') return { ...walked, out };
  return { kind: 'move', ids: [grabbed], pick: out };
}

function walkOf(input: PressInput): Press {
  const { path, movable, item } = input;
  if (input.add) return { kind: 'rect' };
  const chosen = new Set(input.selection);
  const grabbed = path.find((id) => chosen.has(id));
  const held = grabbed !== undefined && item(grabbed) ? itemPress(input, grabbed) : null;
  if (held) return held;
  if (grabbed !== undefined && movable(grabbed)) {
    const ids = runOf(input, grabbed, chosen);
    const copy = input.copy(grabbed);
    // A copy of several or in a list: the pressed one, which a carry takes, is picked (plan 31).
    const again = ids.length === 1 && (copy.item !== undefined || copy.path !== undefined);
    return { kind: 'move', ids, pick: again ? { id: grabbed, ...copy } : null };
  }
  for (const id of path) {
    const press = item(id) ? itemPress(input, id) : null;
    if (press) return press;
    if (movable(id)) return { kind: 'move', ids: [id], pick: { id, ...input.copy(id) } };
    if (input.section(id)) break;
  }
  return { kind: 'rect' };
}
