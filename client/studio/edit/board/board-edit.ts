// The editor's side of the board (plans 30 and 31): a palette item released over the empty stage,
// Delete and Ctrl+D on things, things a gesture placed (their labels, a gap handle, a run of arrow
// presses), arranging the selected things, and the figures following an undo or a redo without a
// load. Every gesture is one request, one undo step. The rules are in `board-ops.ts`,
// `board-sync.ts` and `../../board/arrange/`; this file only wires the board's view, the history
// and the store. Nothing here reads a layout during a gesture.

import type { EditOp, TokenOption } from '../../../../src/edit/index.ts';
import { BOARD_FILE, type Thing } from '../../../../src/shared/values/board.ts';
import { aligned, distributed, tidied } from '../../board/arrange/align.ts';
import type { SpacingToken } from '../../board/arrange/snap.ts';
import type { BoardView } from '../../board/board.ts';
import { worldPoint } from '../../board/place.ts';
import type { Point } from '../../canvas/zoom.ts';
import { getSubtree } from '../api.ts';
import type { EditorContext } from '../context.ts';
import type { Item } from '../insert/rules.ts';
import { pxOf, tokensFor } from '../props/values/steps.ts';
import { text } from '../texts.ts';
import { boardView } from './board-access.ts';
import {
  type ArrangeHow,
  allThingRoots,
  boardKey,
  copyOps,
  dropOnStage,
  newThing,
  overEmptyStage,
  placeOp,
  rootOf,
  stageSource,
  thingOfId,
  thingOfRoot,
} from './board-ops.ts';
import { diffBoard, thingsAfter } from './board-sync.ts';
import { createNudge } from './nudge.ts';

export type BoardEditing = {
  /** A palette item released at `point` (page pixels); `true` when the empty stage took it. */
  dropItem(item: Item, point: { x: number; y: number }): boolean;
  /** Delete or Ctrl+D on a selection of the board; `true` when the board took the key. */
  key(key: 'delete' | 'duplicate'): boolean;
  /** Aligns, distributes or tidies up two or more things; `false` with anything else selected. */
  arrange(how: ArrangeHow): boolean;
  /** Moves the selected things `dx`, `dy` world pixels; `false` with anything else selected. */
  nudge(dx: number, dy: number): boolean;
};

/**
 * The kit's spacing tokens as the board snaps to them: the scale the properties panel offers for
 * `gap`, by size, each named as its variable without `--kit-`.
 */
export function spacingTokens(tokens: readonly TokenOption[]): SpacingToken[] {
  return tokensFor(tokens, 'gap').flatMap((token) => {
    const px = pxOf(token.css);
    return px === null ? [] : [{ name: token.var.replace(/^--kit-/, ''), px }];
  });
}

/** The things whose roots `ids` are. */
const namesOf = (ids: readonly string[]): string[] => ids.flatMap((id) => thingOfRoot(id) ?? []);

const editings = new WeakMap<EditorContext, BoardEditing>();

/** The board's editing for `ctx`: made once, and joined to the board's view as soon as it is there. */
export function boardEditing(ctx: EditorContext): BoardEditing {
  const found = editings.get(ctx);
  if (found) return found;
  const made = createBoardEditing(ctx);
  editings.set(ctx, made);
  return made;
}

function createBoardEditing(ctx: EditorContext): BoardEditing {
  const { store, bridge, history } = ctx;
  let attached: BoardView | null = null;
  /** The things as the editor last wrote or heard them, and the board file's ETag that goes with them. */
  let current: Thing[] = [];
  let tag = store.get().etags[BOARD_FILE] ?? '';
  const known = new Map<string, Thing[]>();
  // A run of arrow presses is written once, as a gesture's places are.
  const nudges = createNudge({ view: () => attach(), commit: (places) => place(places) });

  /** Makes the figures match `next`: moves, adds and removes, never a load of a page card. */
  function follow(view: BoardView, next: Thing[]): void {
    const change = diffBoard(current, next);
    current = next;
    for (const name of change.remove) view.remove(name);
    for (const thing of change.place) view.place(thing.name, thing.x, thing.y);
    for (const thing of change.add) view.add(thing);
  }

  function attach(): BoardView | null {
    const view = boardView();
    if (view === null || view === attached) return view;
    attached = view;
    current = view.things().map((one) => one.thing);
    tag = store.get().etags[BOARD_FILE] ?? '';
    known.set(tag, current);
    view.onPlaced(place);
    return view;
  }

  /** Writes `ops` after a run of nudges still to be written; the figures follow once applied. */
  async function commit(ops: EditOp[], label: string, select: boolean): Promise<boolean> {
    const view = attach();
    if (view === null) return false;
    nudges.flush();
    const outcome = await history.apply({ ops, label, ...(select ? { selectCreated: true } : {}) });
    if (outcome?.outcome !== 'applied') return false;
    // Read after the answer: a request that waited behind another builds on what that one made.
    const expected = thingsAfter(current, ops);
    tag = store.get().etags[BOARD_FILE] ?? tag;
    known.set(tag, expected);
    follow(view, expected);
    return true;
  }

  /** Things one gesture placed, in one request. */
  function place(places: ReadonlyMap<string, Point>): void {
    const ops = [...places].map(([name, at]) => placeOp(name, at.x, at.y));
    if (ops.length > 0) void commit(ops, text('layers.move'), false);
  }

  // An undo or a redo brings the board file back to an ETag it had before: the figures go with it.
  store.subscribe((state) => {
    const view = attach();
    const now = state.etags[BOARD_FILE] ?? '';
    if (view === null || now === tag) return;
    // The first ETag heard (the edit state, read after the board was joined) is the file the page
    // drew the things from.
    const first = tag === '';
    tag = now;
    const things = known.get(now);
    if (things !== undefined) follow(view, things);
    else if (first) known.set(now, current);
  });

  /** What a drop may land in: the page's cards and the things' figures (a thing's frame is wider than its cut). */
  function cardRects(view: BoardView): DOMRect[] {
    const pages = bridge.frames().filter((frame) => view.byFrame(frame) === undefined);
    const things = view.things().map((one) => one.figure);
    return [...pages.map((frame) => frame.element), ...things].map((el) =>
      el.getBoundingClientRect(),
    );
  }

  function dropItem(item: Item, point: { x: number; y: number }): boolean {
    const view = attach();
    const made = stageSource(item);
    if (view === null || made === null || store.get().busy) return false;
    const over = document.elementFromPoint(point.x, point.y);
    if (over === null || over.closest('section.stage-canvas') === null) return false;
    if (!overEmptyStage(cardRects(view), point)) return false;
    // The box takes the width of the card the person edits in; the place is read back from where
    // the board draws it, from the top left of the lead card.
    const card = bridge.cards?.widthOf(bridge.frame) ?? (Number(bridge.frame.element.width) || 0);
    const drawn = worldPoint(point, view.lead.element.getBoundingClientRect(), store.get().zoom);
    const at = view.placeAt(drawn, card);
    const taken = view.things().map((one) => one.thing.name);
    const thing = newThing(made.base, taken, at, card);
    const label = text('palette.insert', { name: made.base });
    void commit(dropOnStage(thing, made.source), label, true);
    return true;
  }

  /** A copy of each thing in `names` beside it, all in one request. */
  async function copy(view: BoardView, names: readonly string[]): Promise<void> {
    const elements = store.get().structure?.elements ?? [];
    const things = names.flatMap(
      (name) => view.things().find((one) => one.thing.name === name)?.thing ?? [],
    );
    const sources = await Promise.all(
      things.map(async (thing) => {
        const child = elements.find((entry) => entry.parent === rootOf(thing.name))?.id;
        const answer = child === undefined ? null : await getSubtree(ctx.slug, child);
        return answer?.ok ? answer.body.source : null;
      }),
    );
    const taken = view.things().map((one) => one.thing.name);
    const ops = things.flatMap((thing, index) => {
      const made = copyOps(thing, taken, sources[index] ?? null);
      // The next copy takes another name.
      for (const op of made) if (op.op === 'addThing') taken.push(op.name);
      return made;
    });
    if (ops.length === 0) return;
    await commit(ops, text('actions.label.duplicate', { count: things.length }), true);
  }

  function key(which: 'delete' | 'duplicate'): boolean {
    const view = attach();
    const { selection, structure } = store.get();
    if (
      view === null ||
      selection.length === 0 ||
      !selection.every((id) => thingOfId(id) !== null)
    ) {
      return false;
    }
    const hashes = new Map((structure?.elements ?? []).map((entry) => [entry.id, entry.hash]));
    const hit = boardKey(which, selection, hashes);
    if (hit.kind === 'remove') {
      void commit(hit.ops, text('actions.label.delete', { count: selection.length }), false);
      return true;
    }
    if (hit.kind === 'copy') {
      void copy(view, hit.names);
      return true;
    }
    return false;
  }

  function arrange(how: ArrangeHow): boolean {
    const view = attach();
    const { selection, edit } = store.get();
    if (view === null || selection.length < 2 || !allThingRoots(selection)) return false;
    nudges.flush();
    const every = view.boxes();
    const boxes = new Map(
      namesOf(selection).flatMap((name) => {
        const box = every.get(name);
        return box === undefined ? [] : [[name, box] as const];
      }),
    );
    const drawn =
      how === 'tidy'
        ? tidied(boxes, spacingTokens(edit?.tokens ?? []))
        : how === 'across' || how === 'down'
          ? distributed(boxes, how === 'across' ? 'x' : 'y')
          : aligned(boxes, how);
    const ops = [...view.placeDrawn(drawn)].map(([name, at]) => placeOp(name, at.x, at.y));
    if (ops.length > 0) {
      void commit(ops, text('board.arrange.label', { count: boxes.size }), false);
    }
    return true;
  }

  function nudge(dx: number, dy: number): boolean {
    const { selection } = store.get();
    if (attach() === null || !allThingRoots(selection)) return false;
    nudges.press(namesOf(selection), dx, dy);
    return true;
  }

  return { dropItem, key, arrange, nudge };
}
