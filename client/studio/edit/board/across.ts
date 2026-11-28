// The editor's ops for a carry across the edge of a card (plan 31, CB5): an element taken out of
// the page into a thing of its own, or copied out, and put into the page again. Pure functions
// over plain data, tested without a DOM; the server makes each op's inverse, so one undo gives
// every file back. A thing's root is a section root to the server, so an element goes in and out
// by `moveElement` beside `addThing` and `removeThing`, one request. A copy let go in a card is
// that card's drop (`../insert/frame-drop.ts`). `thingsOut` names and places the things.

import type { EditOp } from '../../../../src/edit/index.ts';
import { MAX_BOX, type Thing } from '../../../../src/shared/values/board.ts';
import type { Subtree } from '../../../../src/studio/api/edit/structure-schemas.ts';
import { type Box, type Point, unionBox } from '../../canvas/zoom.ts';
import type { Answer } from '../api.ts';
import type { EditorState } from '../store.ts';
import { addThingOp, newThing, rootOf } from './board-ops.ts';

export type Home = NonNullable<Thing['home']>;
export type Place = Home['place'];
type Structure = NonNullable<EditorState['structure']>;
/** An element's code and the TSX file it is in, so a copy brings its class rules along. */
export type Source = { source: string; file: string };

/** The sources `getSubtree` answered, by element id; an answer that failed is left out. */
export function sourcesOf(answers: readonly Answer<Subtree>[]): Map<string, Source> {
  return new Map(
    answers.flatMap((answer): [string, Source][] =>
      answer.ok ? [[answer.body.id, { source: answer.body.source, file: answer.body.file }]] : [],
    ),
  );
}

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
 * An element of a thing moved into the page at `slot`: the thing goes away when the element is
 * its root's only child.
 */
export function inOps(
  thing: Thing,
  elementId: string,
  slot: { anchor: string; place: Place },
  structure: Structure,
): EditOp[] {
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
  return inOps(thing, elementId, home, structure);
}

/**
 * The things elements carried out of a card become: a thing each, named for its component, its box
 * as wide as the element, set down as they stood (`boxes`, world pixels, `null` for one not found)
 * with the top left of the box around them all at `at` (from the lead frame's top left), where
 * the spare's picture of them was let go; taken at a card `card` wide. A move keeps where each
 * stood in the page (`home`, as if the others had gone already).
 */
export function thingsOut(input: {
  ids: readonly string[];
  boxes: readonly (Box | null)[];
  at: Point;
  card: number;
  copy: boolean;
  structure: Structure;
  taken: readonly string[];
  placeAt(at: Point, card: number): Point;
}): Thing[] {
  const { ids, boxes, at, card, structure } = input;
  const taken = [...input.taken];
  const around = unionBox(boxes.filter((box): box is Box => box !== null));
  return ids.map((id, index) => {
    const entry = structure.elements.find((one) => one.id === id);
    const box = boxes[index] ?? null;
    const shift = around && box ? { x: box.x - around.x, y: box.y - around.y } : { x: 0, y: 0 };
    const place = input.placeAt({ x: at.x + shift.x, y: at.y + shift.y }, card);
    const thing = newThing(entry?.component ?? entry?.tag ?? 'Thing', taken, place, card);
    taken.push(thing.name);
    const rest = structure.elements.filter((one) => one.id === id || !ids.includes(one.id));
    const home = input.copy ? null : homeOf(id, { ...structure, elements: rest });
    return {
      ...thing,
      ...(box ? { box: Math.min(MAX_BOX, Math.max(1, Math.round(box.width))) } : {}),
      ...(home ? { home } : {}),
    };
  });
}
