// The editor's ops for a carry across the edge of a card (plan 31, CB5): an element taken out of
// the page into a thing of its own, put into the page again, or copied either way. Pure functions
// over plain data, tested without a DOM; the server makes each op's inverse, so one undo gives
// every file back. A thing's root is a section root to the server, so an element goes in and out
// by `moveElement` beside `addThing` and `removeThing`, one request.

import type { EditOp } from '../../../../src/edit/index.ts';
import type { Thing } from '../../../../src/shared/values/board.ts';
import type { EditorState } from '../store.ts';
import { addThingOp, rootOf } from './board-ops.ts';

export type Home = NonNullable<Thing['home']>;
export type Place = Home['place'];
type Structure = NonNullable<EditorState['structure']>;
type Source = { source: string; file: string };

/**
 * Where `id` stands among its siblings: after the one before it, else before the one after it,
 * else first in its parent. `null` for an element the structure lacks and for a root.
 */
export function homeOf(id: string, structure: Structure): Home | null {
  const entry = structure.elements.find((element) => element.id === id);
  if (entry === undefined || entry.parent === null) return null;
  const siblings = structure.elements.filter((element) => element.parent === entry.parent);
  const at = siblings.findIndex((element) => element.id === id);
  const before = siblings[at - 1];
  if (before !== undefined) return { anchor: before.id, place: 'after' };
  const after = siblings[at + 1];
  if (after !== undefined) return { anchor: after.id, place: 'before' };
  return { anchor: entry.parent, place: 'first' };
}

/**
 * Elements out of the page, `things[i]` taking `ids[i]`. A move adds the thing (it carries its
 * `home`) and moves the element into its root; a copy adds the thing and inserts the element's
 * source with the file it came from, so its class rules come along. A copy with no source is left out.
 */
export function outOps(
  ids: readonly string[],
  things: readonly Thing[],
  copy: boolean,
  sources: ReadonlyMap<string, Source>,
): EditOp[] {
  return ids.flatMap((id, at): EditOp[] => {
    const thing = things[at];
    if (thing === undefined) return [];
    const anchor = rootOf(thing.name);
    if (!copy) {
      return [addThingOp(thing), { op: 'moveElement', id, anchor, place: 'first' }];
    }
    const from = sources.get(id);
    if (from === undefined) return [];
    return [
      addThingOp(thing),
      { op: 'insertElement', anchor, place: 'first', source: from.source, from: from.file },
    ];
  });
}

/**
 * An element of a thing into the page at `slot`. A move takes the thing away when the element is
 * its root's only child. A copy leaves the thing as it is and needs the element's `source` (none:
 * no ops).
 */
export function inOps(
  thing: Thing,
  elementId: string,
  slot: { anchor: string; place: Place },
  copy: boolean,
  structure: Structure,
  source?: Source,
): EditOp[] {
  if (copy) {
    if (source === undefined) return [];
    return [{ op: 'insertElement', ...slot, source: source.source, from: source.file }];
  }
  const ops: EditOp[] = [{ op: 'moveElement', id: elementId, ...slot }];
  const root = rootOf(thing.name);
  const children = structure.elements.filter((element) => element.parent === root);
  if (children.length === 1 && children[0]?.id === elementId) {
    ops.push({ op: 'removeThing', name: thing.name });
  }
  return ops;
}

/**
 * Put back: the element of a thing to its `home`. `null` when the thing has none or its anchor is
 * no longer in the structure.
 */
export function putBackOps(thing: Thing, elementId: string, structure: Structure): EditOp[] | null {
  const home = thing.home;
  if (home === undefined || !structure.elements.some((element) => element.id === home.anchor)) {
    return null;
  }
  return inOps(thing, elementId, home, false, structure);
}
