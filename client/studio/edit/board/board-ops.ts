// The editor's requests for the board (plan 30, task 3): a component from the palette dropped on the
// empty stage, a place, a removal and a copy of a thing. Pure functions over plain data, tested
// without a DOM; `board-edit.ts` wires them to the page. The operations are the server's (C6).

import type { EditOp } from '../../../../src/edit/index.ts';
import { MAX_BOX, type Thing } from '../../../../src/shared/values/board.ts';
import type {
  Structure,
  StructureEntry,
} from '../../../../src/studio/api/edit/structure-schemas.ts';
import type { Align } from '../../board/arrange/align.ts';
import { placeOf } from '../../board/place.ts';
import { codeOf, type Item, iconCode } from '../insert/rules.ts';

/** The width a component from the palette gets for its box until its frame tells the real one. */
export const PALETTE_BOX = 320;

/** The gap between a thing and its copy, in world pixels. */
export const COPY_GAP = 24;

/**
 * The root of a thing the same request adds: its template's (`thingTsx`), which the server keeps
 * by place. Any other root is read from the structure (`thingRoot`), never spelled (ADR 0104).
 */
export const freshRoot = (name: string): string => `board/${name}:div`;

const INSIDE = /^board\/([A-Z][A-Za-z0-9]*):/;

/** The thing `id` belongs to (its root or an element inside it); `null` for an element of the page. */
export function thingOfId(id: string): string | null {
  return INSIDE.exec(id)?.[1] ?? null;
}

/**
 * The element the thing's component returns, as the structure reads it: the id the thing is
 * picked by. `null` before the structure is read, and when none of its file's elements is
 * returned. A thing whose file lists no element at all (it does not compile) is picked by its
 * template's root, so it can still be taken off the board.
 */
export function thingRoot(structure: Structure | null, name: string): string | null {
  if (structure === null) return null;
  const prefix = `board/${name}:`;
  const own = structure.elements.filter((entry) => entry.id.startsWith(prefix));
  if (own.length === 0) return freshRoot(name);
  return own.find((entry) => entry.returned)?.id ?? null;
}

/**
 * The elements a thing holds: the children of its returned root. None while no root is read,
 * never the elements that have no parent.
 */
export function thingChildren(structure: Structure | null, name: string): StructureEntry[] {
  const root = thingRoot(structure, name);
  if (structure === null || root === null) return [];
  return structure.elements.filter((entry) => entry.parent === root);
}

/** The thing whose returned root `id` is; `null` for any other element. */
export function thingOfRoot(structure: Structure | null, id: string): string | null {
  const name = thingOfId(id);
  return name !== null && thingRoot(structure, name) === id ? name : null;
}

/** How things are arranged: aligned, spread out along an axis, or tidied up (plan 31). */
export type ArrangeHow = Align | 'across' | 'down' | 'tidy';

/** Whether `ids` are some things' roots and nothing else (the selection the board's keys and tools act on). */
export const allThingRoots = (structure: Structure | null, ids: readonly string[]): boolean =>
  ids.length > 0 && ids.every((id) => thingOfRoot(structure, id) !== null);

/** The one thing every id of `ids` belongs to; `null` for none, for the page's elements or for two things. */
export function oneThingOf(ids: readonly string[]): string | null {
  const names = new Set(ids.map(thingOfId));
  const [name] = names;
  return names.size === 1 && name !== undefined ? name : null;
}

/** A name for a thing from a component's name: letters and digits, a capital first, at most 40. */
function stemOf(base: string): string {
  const plain = base.replace(/[^A-Za-z0-9]/g, '');
  const named = /^[A-Za-z]/.test(plain) ? plain : `Thing${plain}`;
  return `${named.charAt(0).toUpperCase()}${named.slice(1)}`.slice(0, 36);
}

/**
 * `Button1`, `Button2`, …: the first name of `base` that no thing has. Always with a number: the
 * thing's own component is named so in a file that takes `Button` from the kit.
 */
export function freeName(base: string, taken: readonly string[]): string {
  const stem = stemOf(base);
  const used = new Set(taken);
  for (let count = 1; ; count += 1) {
    const name = `${stem}${count}`;
    if (!used.has(name)) return name;
  }
}

const whole = (value: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, Math.round(Number.isFinite(value) ? value : 0)));

/** The thing a drop makes: the box is the palette's width, the card is the edit card's width. */
export function newThing(
  base: string,
  taken: readonly string[],
  at: { x: number; y: number },
  card: number,
): Thing {
  const width = whole(card, 1, MAX_BOX);
  return {
    name: freeName(base, taken),
    ...placeOf(at.x, at.y),
    box: Math.min(PALETTE_BOX, width),
    card: width,
  };
}

/** The `addThing` of a thing, with the marks it carries. */
export const addThingOp = (thing: Thing): EditOp => ({
  op: 'addThing',
  name: thing.name,
  x: thing.x,
  y: thing.y,
  box: thing.box,
  card: thing.card,
  ...(thing.home === undefined ? {} : { home: thing.home }),
  ...(thing.variant === undefined ? {} : { variant: thing.variant }),
  ...(thing.fit === undefined ? {} : { fit: thing.fit }),
});

/** What goes into a new thing: first in its empty root. */
const fillOp = (name: string, source: string): EditOp => ({
  op: 'insertElement',
  anchor: freshRoot(name),
  place: 'first',
  source,
});

/** A component dropped on the empty stage: the thing, then the component in it, one request. */
export function dropOnStage(thing: Thing, source: string | null): EditOp[] {
  return source === null ? [addThingOp(thing)] : [addThingOp(thing), fillOp(thing.name, source)];
}

/** What a palette item makes on the board: the name to start from and its code; `null` for a
 * section (it goes into the page) and for a component that needs props. */
export function stageSource(item: Item): { base: string; source: string } | null {
  if (item.kind === 'section') return null;
  const source =
    item.kind === 'icon' ? iconCode(item.component, item.name) : codeOf(item.component);
  if (source === null) return null;
  return { base: item.kind === 'icon' ? item.component : item.component.name, source };
}

/** A copy lies beside `thing`, to its right, with the copy of its element in it (`null`: none). */
export function copyOps(thing: Thing, taken: readonly string[], source: string | null): EditOp[] {
  const copy: Thing = {
    ...thing,
    name: freeName(thing.name.replace(/[0-9]+$/, ''), taken),
    ...placeOf(thing.x + thing.box + COPY_GAP, thing.y),
  };
  return dropOnStage(copy, source);
}

/** The write of a new place, from the board file alone. */
export const placeOp = (name: string, x: number, y: number): EditOp => ({
  op: 'placeThing',
  name,
  ...placeOf(x, y),
});

export type KeyHit =
  | { kind: 'remove'; ops: EditOp[] }
  | { kind: 'copy'; names: string[] }
  | { kind: 'none' };

/**
 * What Delete or Ctrl+D does in the board. Delete: a thing's root is `removeThing`, an element
 * inside a thing `removeElement` (none of its own when its thing goes too). Ctrl+D: a copy of each
 * thing whose root is selected; an element inside a thing is duplicated as any element is. A
 * selection with nothing of the board is none of the board's. The structure says which id is a
 * thing's root, and gives the hash `removeElement` carries.
 */
export function boardKey(
  key: 'delete' | 'duplicate',
  selection: readonly string[],
  structure: Structure | null,
): KeyHit {
  const roots = selection.flatMap((id) => thingOfRoot(structure, id) ?? []);
  if (key === 'duplicate') {
    return roots.length > 0 ? { kind: 'copy', names: roots } : { kind: 'none' };
  }
  const ops: EditOp[] = [];
  for (const id of selection) {
    const thing = thingOfId(id);
    if (thing === null) continue;
    if (thingOfRoot(structure, id) !== null) ops.push({ op: 'removeThing', name: thing });
    // An element inside a thing that goes with it needs no second removal.
    else if (!roots.includes(thing)) {
      const hash = structure?.elements.find((entry) => entry.id === id)?.hash;
      ops.push({ op: 'removeElement', id, ...(hash === undefined ? {} : { hash }) });
    }
  }
  return ops.length > 0 ? { kind: 'remove', ops } : { kind: 'none' };
}

type Rect = { left: number; top: number; right: number; bottom: number };

/** Whether `point` is over none of `rects` (the page cards and the things' figures). */
export function overEmptyStage(rects: readonly Rect[], point: { x: number; y: number }): boolean {
  return !rects.some(
    (rect) =>
      point.x >= rect.left &&
      point.x <= rect.right &&
      point.y >= rect.top &&
      point.y <= rect.bottom,
  );
}
