// A move dropped in the frame (spec 4b, decision 11): the frame has already moved the nodes as a
// preview and posted `drop` with the dragged ids and the slot. This sends the moves through the
// history, like a drop in the layers tree. When the server does not apply them (a refusal, a
// conflict, an error), nothing was written and no build follows, so the frame is loaded again to
// show the code as it is instead of the preview.
//
// Plan 31: a drag carried from another card drops here the same way. One that takes a thing's
// element out of its thing (into the page or into another thing) is `inOps`, which takes the thing
// off the board when the element was all it held; the thing's figure stays over the card until the
// card shows the new build (`../../board/carry/`), and goes back to its place when nothing is written.
// Let go on a place of the list its home is in (the drop's `path`, FX4), it is Put back there, into
// the copy that place is. A carry with Alt held (`copy` on its source) copies instead: the elements
// stay where they are and their code lands at the slot, in one request.

import type { EditOp } from '../../../../src/edit/index.ts';
import type { Structure } from '../../../../src/studio/api/edit/structure-schemas.ts';
import type { Place } from '../../../channel/structure-protocol.ts';
import { getSubtree } from '../api.ts';
import { inOps, putBackOps, type Source, sourcesOf } from '../board/across.ts';
import { boardView } from '../board/board-access.ts';
import { boardEditing } from '../board/board-edit.ts';
import { thingOfId } from '../board/board-ops.ts';
import type { EditorContext } from '../context.ts';
import { partDone, partOf } from '../structure/list-parts.ts';
import { sayDone } from '../structure/refusal-note.ts';
import { text } from '../texts.ts';
import { mountFileDrop } from './file-drop.ts';

type Slot = { anchor: string; place: Place };

/** `ids` in document order (the structure's); an id it does not know goes first. */
function inOrder(ids: readonly string[], structure: Structure): string[] {
  const order = structure.elements.map((entry) => entry.id);
  return [...ids].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

/**
 * The moves a drop makes, one per dragged id in document order. The first goes to the slot; each
 * next one goes right after the one before it, so the group keeps its order (ids name elements
 * as they were before the request, which the server follows through every op).
 */
export function frameMoveOps(ids: readonly string[], slot: Slot, structure: Structure): EditOp[] {
  const hashes = new Map(structure.elements.map((entry) => [entry.id, entry.hash]));
  const sorted = inOrder(ids, structure);
  return sorted.map((id, index): EditOp => {
    const previous = sorted[index - 1];
    const at = previous === undefined ? slot : { anchor: previous, place: 'after' as const };
    const hash = hashes.get(id);
    return { op: 'moveElement', id, ...at, ...(hash === undefined ? {} : { hash }) };
  });
}

/**
 * The copies a drop with Alt makes: each element's code inserted at the slot with the file it came
 * from, in document order. After an anchor or first in it each insert lands at the same place, so
 * the last goes first. None when any element's code is missing.
 */
export function frameCopyOps(
  ids: readonly string[],
  slot: Slot,
  structure: Structure,
  sources: ReadonlyMap<string, Source>,
): EditOp[] {
  const sorted = inOrder(ids, structure);
  if (sorted.some((id) => !sources.has(id))) return [];
  const order = slot.place === 'after' || slot.place === 'first' ? sorted.reverse() : sorted;
  return order.flatMap((id): EditOp[] => {
    const from = sources.get(id);
    return from ? [{ op: 'insertElement', ...slot, source: from.source, from: from.file }] : [];
  });
}

/**
 * The thing a drop takes its elements out of: elements of one thing (one, or all that a thing
 * dragged in by its name holds), dropped beside anything that is not of that thing. `null` for
 * every other drop (elements of the page, or of several things, move as any do).
 */
export function thingLeft(ids: readonly string[], anchor: string): string | null {
  const [first] = ids;
  const thing = first === undefined ? null : thingOfId(first);
  if (thing === null || ids.some((id) => thingOfId(id) !== thing)) return null;
  return thingOfId(anchor) !== thing ? thing : null;
}

/**
 * Loads the edit card's frame again from the code as it is: it still shows the preview of a drop
 * or of a reordered item that was not written.
 */
export function reloadFrame(bridge: Pick<EditorContext['bridge'], 'frame'>): void {
  const frame = bridge.frame.element;
  const again = frame.src;
  frame.src = again;
}

/** A copy of each element at the slot, one undo step; nothing written, the card shows the code. */
async function copyIn(ctx: EditorContext, ids: readonly string[], slot: Slot): Promise<void> {
  const answers = await Promise.all(ids.map((id) => getSubtree(ctx.slug, id)));
  const { structure } = ctx.store.get();
  const ops = structure ? frameCopyOps(ids, slot, structure, sourcesOf(answers)) : [];
  const label = text('board.copy.label', { count: ids.length });
  const outcome = ops.length > 0 ? await ctx.history.apply({ ops, label }) : null;
  if (outcome?.outcome !== 'applied') reloadFrame(ctx.bridge);
}

export function mountFrameDrop(ctx: EditorContext): void {
  const { bridge, store, history } = ctx;
  // A file dragged in from the desktop (spec 4c, goal 10) is the same kind of drop.
  mountFileDrop(ctx);
  // The board's editing hears the store from here on: undo and redo move its figures (plan 30).
  boardEditing(ctx);
  bridge.on((message) => {
    if (message.type !== 'drop' || message.source.kind !== 'move') return;
    const { structure } = store.get();
    if (!structure) return;
    const slot = { anchor: message.anchor, place: message.place };
    if (message.source.copy) {
      void copyIn(ctx, message.source.ids, slot);
      return;
    }
    const name = thingLeft(message.source.ids, message.anchor);
    const view = boardView();
    const thing = view?.things().find((one) => one.thing.name === name)?.thing;
    const { ids } = message.source;
    const [element] = ids;
    if (view && thing && element !== undefined) {
      // On a place of the list its home is in: Put back, into the copy that place is (FX4).
      const listed = ids.length === 1 ? message.path : undefined;
      const home = listed && thing.home && { ...thing.home, path: [...listed] };
      const ops = home
        ? putBackOps({ ...thing, home }, element, structure)
        : inOps(thing, inOrder(ids, structure), slot, structure);
      const label = home ? text('board.putBack') : text('board.in.label', { name: thing.name });
      const written = ops ? boardEditing(ctx).lay(ops, label) : Promise.resolve(null);
      // Nothing written: the figure held over the card goes back to its place.
      void written.then((outcome) => {
        if (outcome?.outcome !== 'applied') view.place(thing.name, thing.x, thing.y);
      });
      return;
    }
    const ops = frameMoveOps(message.source.ids, slot, structure);
    if (ops.length === 0) return;
    // A part of a list item moves in the template: once written, that is said (ADR 0065).
    const [only] = message.source.ids;
    const part =
      only === undefined || message.source.ids.length !== 1 ? null : partOf(store.get(), only);
    void history.apply({ ops, label: text('layers.move') }).then((outcome) => {
      if (outcome?.outcome !== 'applied') reloadFrame(bridge);
      else if (part !== null) sayDone(ctx.main, partDone(part, 'move'));
    });
  });
}
