// The editor's ops for a carry across the edge of a card (plan 31, CB5): an element taken out of
// the page into a thing of its own, or copied out, and put into the page again. Pure functions
// over plain data, tested without a DOM; the server makes each op's inverse, so one undo gives
// every file back. A thing's root is a section root to the server, so an element goes in and out
// by `moveElement` beside `addThing` and `removeThing`, one request. A copy let go in a card is
// that card's drop (`../insert/frame-drop.ts`). `thingsOut` names and places the things.
// One copy of a `.map` goes with its `path` (FX4): `carriedAs` says what the server does with it,
// and a thing whose copy's entry left its array keeps that copy as its home, for Put back.

import type { EditOp } from '../../../../src/edit/index.ts';
import { MAX_BOX, type Thing } from '../../../../src/shared/values/board.ts';
import type { CopyRead } from '../../../../src/shared/values/reads.ts';
import type { Subtree } from '../../../../src/studio/api/edit/structure-schemas.ts';
import { type Box, type Point, unionBox } from '../../canvas/zoom.ts';
import type { Answer } from '../api.ts';
import { isWithin } from '../layers/tree-drag.ts';
import type { EditorState } from '../store.ts';
import { addThingOp, freshRoot, newThing, thingChildren } from './board-ops.ts';

export type Home = NonNullable<Thing['home']>;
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
 * else first or last in its parent. A sibling written as an expression's own JSX (a `.map`'s row,
 * a condition's branch) is no place to stand by: nothing goes into the expression. `null` for an
 * element the structure lacks, for a root, and for one between two such siblings.
 */
export function homeOf(id: string, structure: Structure): Home | null {
  const entry = structure.elements.find((element) => element.id === id);
  if (entry === undefined || entry.parent === null) return null;
  const siblings = structure.elements.filter((element) => element.parent === entry.parent);
  const at = siblings.findIndex((element) => element.id === id);
  const before = siblings[at - 1];
  const after = siblings[at + 1];
  if (before?.movable === null) return { anchor: before.id, place: 'after' };
  if (after?.movable === null) return { anchor: after.id, place: 'before' };
  if (before === undefined) return { anchor: entry.parent, place: 'first' };
  if (after === undefined) return { anchor: entry.parent, place: 'last' };
  return null;
}

/** The parts of a table, which draw only inside one (HTML's table model). */
const TABLE_PARTS = new Set([
  'caption',
  'colgroup',
  'col',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
]);

/**
 * Why elements cannot lie on the board on their own: a part of a table, or an element of a
 * drawing (an `svg` around it), draws only inside its parent. `null` when every one can.
 */
export function boundOf(ids: readonly string[], structure: Structure): 'table' | 'drawing' | null {
  const byId = new Map(structure.elements.map((element) => [element.id, element]));
  for (const id of ids) {
    const entry = byId.get(id);
    if (entry && TABLE_PARTS.has(entry.tag)) return 'table';
    for (let up = byId.get(entry?.parent ?? ''); up; up = byId.get(up.parent ?? '')) {
      if (up.tag === 'svg') return 'drawing';
    }
  }
  return null;
}

/**
 * What the server does with the element `id` carried out of the page as the copy at `path`
 * (FX4), named as its modes are: `move` the element, which stands in no list or names no copy;
 * `row` when the structure says it leaves as a row (`row` of its entry, the server's `rowAt`):
 * the copy's entry leaves its array, so the copy leaves the page; `copy` for any other part of a
 * list, which stays while a copy of it goes.
 */
export function carriedAs(
  id: string,
  path: readonly number[] | undefined,
  structure: Structure,
): 'move' | 'row' | 'copy' {
  const entry = structure.elements.find((element) => element.id === id);
  if (path === undefined || !entry?.lists?.length) return 'move';
  return entry.row === true ? 'row' : 'copy';
}

/**
 * Where the thing of a moved element keeps that it stood (`Thing.home`, `carriedAs`): beside its
 * siblings for a move; the copy, beside the template that renders the others, for a row; none for
 * a copy, which never left the page.
 */
function homeAt(
  id: string,
  path: readonly number[] | undefined,
  structure: Structure,
): Home | null {
  const how = carriedAs(id, path, structure);
  if (how === 'move') return homeOf(id, structure);
  if (how === 'copy' || path === undefined) return null;
  return { anchor: id, place: 'after', path: [...path] };
}

/**
 * Elements out of the page, `things[i]` taking `ids[i]`. A move adds the thing (it carries its
 * `home`) and moves the element into its root; a copy adds the thing and inserts the element's
 * source with the file it came from, so its class rules come along. A copy with no source is left
 * out. `path`: the copy of the one element carried (FX4), which the move or the insert names.
 * `reads`: by element, the values of the copy pressed (`readsUnder`); a copy with some goes
 * `detached` from its original, which the server writes them into as literals.
 */
export function outOps(
  ids: readonly string[],
  things: readonly Thing[],
  copy: boolean,
  sources: ReadonlyMap<string, Source>,
  path: readonly number[] | undefined,
  reads?: ReadonlyMap<string, readonly CopyRead[]>,
): EditOp[] {
  const named = path === undefined ? {} : { path: [...path] };
  return ids.flatMap((id, at): EditOp[] => {
    const thing = things[at];
    if (thing === undefined) return [];
    const anchor = freshRoot(thing.name);
    if (!copy) {
      return [addThingOp(thing), { op: 'moveElement', id, anchor, place: 'first', ...named }];
    }
    const from = sources.get(id);
    if (from === undefined) return [];
    const { source, file } = from;
    const own = reads?.get(id) ?? [];
    const detached = own.length > 0 ? { detached: { of: id, reads: [...own] } } : {};
    return [
      addThingOp(thing),
      { op: 'insertElement', anchor, place: 'first', source, from: file, ...named, ...detached },
    ];
  });
}

/**
 * The values of the copy pressed (`CopyRead`) that each of `ids` keeps: those of the element and
 * of what is inside it, by the structure's parents. Those of no carried element (another file's
 * component drawn inside) are left out.
 */
export function readsUnder(
  ids: readonly string[],
  reads: readonly CopyRead[],
  structure: Structure,
): Map<string, CopyRead[]> {
  const rows = new Map(structure.elements.map((entry) => [entry.id, entry]));
  return new Map(ids.map((id) => [id, reads.filter((read) => isWithin(rows, read.id, id))]));
}

/**
 * Elements of a thing moved into the page at `slot` in their order, each next one after the one
 * before (ids as before the request; with a `path`, the one element into that copy of its list:
 * Put back). The thing goes away when they were every child of its root.
 */
export function inOps(
  thing: Thing,
  ids: readonly string[],
  slot: Home,
  structure: Structure,
): EditOp[] {
  const ops = ids.map((id, at): EditOp => {
    const before = ids[at - 1];
    const place = before === undefined ? slot : { anchor: before, place: 'after' as const };
    return { op: 'moveElement', id, ...place };
  });
  const children = thingChildren(structure, thing.name);
  if (children.length === ids.length && children.every((child) => ids.includes(child.id))) {
    ops.push({ op: 'removeThing', name: thing.name });
  }
  return ops;
}

/**
 * Put back: the element of a thing to its `home`, the copy of its list there too when the home
 * names one (FX4), with the whitespace it left with on its side of it and the names of the kit
 * import there (`gap` and `imported`, which the server wrote into the home). `null` when the thing has none or its anchor is no longer in the structure.
 */
export function putBackOps(thing: Thing, elementId: string, structure: Structure): EditOp[] | null {
  const home = thing.home;
  if (home === undefined || !structure.elements.some((element) => element.id === home.anchor)) {
    return null;
  }
  return inOps(thing, [elementId], home, structure);
}

/**
 * The list a thing's element goes home to (FX4): the root of the innermost list around its home's
 * anchor, when the home names a copy; a drag back into a card offers the places of that list.
 */
export function homeList(thing: Thing, structure: Structure): string | undefined {
  const home = thing.home;
  if (home?.path === undefined) return undefined;
  return structure.elements.find((element) => element.id === home.anchor)?.lists?.at(-1);
}

/**
 * The things elements carried out of a card become: a thing each, named for its component, its box
 * as wide as the element, set down as they stood (`boxes`, world pixels, `null` for one not found)
 * with the top left of the box around them all at `at` (from the lead frame's top left), where
 * the spare's picture of them was let go; taken at a card `card` wide. A move keeps where each
 * stood in the page (`home`, as if the others had gone already, `homeAt`).
 */
export function thingsOut(input: {
  ids: readonly string[];
  boxes: readonly (Box | null)[];
  at: Point;
  card: number;
  copy: boolean;
  /** The copy of the one element carried, as its frame named it (FX4). */
  path: readonly number[] | undefined;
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
    const home = input.copy ? null : homeAt(id, input.path, { ...structure, elements: rest });
    return {
      ...thing,
      // Up to the whole pixel: a box a fraction narrower than the element breaks its text's lines.
      ...(box ? { box: Math.min(MAX_BOX, Math.max(1, Math.ceil(box.width))) } : {}),
      ...(home ? { home } : {}),
    };
  });
}
