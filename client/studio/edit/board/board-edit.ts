// The editor's side of the board (plans 30 and 31): a palette item released over the empty stage,
// Delete and Ctrl+D on things, things a gesture placed (their labels, a gap handle, a run of arrow
// presses), arranging the selected things, and the figures following an undo or a redo without a
// load. Every gesture is one request, one undo step. The rules are in `board-ops.ts`,
// `board-sync.ts` and `../../board/arrange/`; this file only wires the board's view, the history
// and the store. Nothing here reads a layout during a gesture.

import type { EditOp, TokenOption } from '../../../../src/edit/index.ts';
import { BOARD_FILE, type Thing } from '../../../../src/shared/values/board.ts';
import type { EditOutcome } from '../../../../src/studio/api/edit/edit-schemas.ts';
import type { Structure } from '../../../../src/studio/api/edit/structure-schemas.ts';
import { aligned, distributed, tidied } from '../../board/arrange/align.ts';
import type { SpacingToken } from '../../board/arrange/snap.ts';
import type { BoardView } from '../../board/board.ts';
import { standIn } from '../../board/carry/drawn.ts';
import { worldPoint } from '../../board/place.ts';
import { actsOf, showVariant, type ThingAct, type ThingActState } from '../../board/thing-view.ts';
import { compareWithElement } from '../../canvas/overlay.ts';
import type { Point } from '../../canvas/zoom.ts';
import { aiControl } from '../ai/control.ts';
import { variantKey } from '../ai/requests.ts';
import { getPalette, getSubtree } from '../api.ts';
import type { EditorContext } from '../context.ts';
import { previewOf } from '../insert/previews.ts';
import type { Item } from '../insert/rules.ts';
import { pxOf, tokensFor } from '../props/values/steps.ts';
import { text } from '../texts.ts';
import { putBackOps } from './across.ts';
import { boardView } from './board-access.ts';
import {
  type ArrangeHow,
  allThingRoots,
  boardKey,
  COPY_GAP,
  copyOps,
  dropOnStage,
  freshRoot,
  newThing,
  oneThingOf,
  overEmptyStage,
  placeOp,
  stageSource,
  thingChildren,
  thingOfId,
  thingOfRoot,
} from './board-ops.ts';
import { diffBoard } from './board-sync.ts';
import { createNudge } from './nudge.ts';
import { originGone, putBackOrigin } from './origin.ts';

type Mark = NonNullable<Thing['variant']>;

export type BoardEditing = {
  /** A palette item released at `point` (page pixels); `true` when the empty stage took it. */
  dropItem(item: Item, point: { x: number; y: number }): boolean;
  /** Delete or Ctrl+D on a selection of the board; `true` when the board took the key. */
  key(key: 'delete' | 'duplicate'): boolean;
  /** Aligns, distributes or tidies up two or more things; `false` with anything else selected. */
  arrange(how: ArrangeHow): boolean;
  /** Moves the selected things `dx`, `dy` world pixels; `false` with anything else selected. */
  nudge(dx: number, dy: number): boolean;
  /** The element of a thing with a `home` to its place in the page; `false` when it was not put back. */
  putBack(name: string): Promise<boolean>;
  /** A variant of Claude's on the page in place of its element, its request's things gone, one request. */
  use(name: string): Promise<boolean>;
  /** A variant thing taken off the board. */
  discard(name: string): Promise<boolean>;
  /** The actions of the one thing `selection` is in (its root or an element of it), each with why it is off; none for any other selection. */
  thingActs(selection: readonly string[]): ThingActState[];
  /** Runs `act` on the one thing the selection is in; `false` when it is off or there is no such thing. */
  act(act: ThingAct): Promise<boolean>;
  /** Where Claude's row of variants starts (right of the cards), their card width, the names in use. */
  rowStart(): { at: Point; card: number; taken: string[] } | null;
  /** Things written in one request, the figures following; `null` without a board or an answer. */
  lay(ops: EditOp[], label: string): Promise<EditOutcome | null>;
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
const namesOf = (structure: Structure | null, ids: readonly string[]): string[] =>
  ids.flatMap((id) => thingOfRoot(structure, id) ?? []);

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
  /** The board file's ETag the figures were last drawn for. */
  let tag = store.get().etags[BOARD_FILE] ?? '';
  // A run of arrow presses is written once, as a gesture's places are.
  const nudges = createNudge({ view: () => attach(), commit: (places) => place(places) });

  /** The things as the figures show them now. */
  const shown = (view: BoardView): Thing[] => view.things().map((one) => one.thing);

  /** Makes the figures match `next`: moves, adds, removes and marks, never a load of a page card. */
  function follow(view: BoardView, next: Thing[]): void {
    const change = diffBoard(shown(view), next);
    for (const name of change.remove) view.remove(name);
    for (const thing of change.place) view.place(thing.name, thing.x, thing.y);
    for (const thing of change.add) view.add(thing);
    for (const thing of change.mark) view.update(thing);
    refresh(view);
  }

  function attach(): BoardView | null {
    const view = boardView();
    if (view === null || view === attached) return view;
    // Once a board is there: an undo or a redo writes a run of nudges first, so it takes the run.
    if (attached === null) history.onBack(nudges.flush);
    attached = view;
    tag = store.get().etags[BOARD_FILE] ?? '';
    view.onPlaced(place);
    refresh(view);
    return view;
  }

  /**
   * Writes `ops` after a run of nudges still to be written; the figures follow its answer. With
   * `select` the things it made are selected.
   */
  async function commit(
    ops: EditOp[],
    label: string,
    select: boolean,
  ): Promise<EditOutcome | null> {
    const view = attach();
    if (view === null) return null;
    nudges.flush();
    const outcome = await history.apply({ ops, label });
    // The things a request made are selected as things, by their roots, as a click on a label
    // selects one: not the elements it put into them as well.
    if (select && outcome?.outcome === 'applied') {
      store.set({
        selection: ops.flatMap((op) => (op.op === 'addThing' ? [freshRoot(op.name)] : [])),
      });
    }
    return outcome;
  }

  const applied = async (written: Promise<EditOutcome | null>): Promise<boolean> =>
    (await written)?.outcome === 'applied';

  /**
   * Why Put back cannot put `thing` back now: it holds more than one element (its home is the
   * place of one), its place is gone, or no element of it is read.
   */
  function goneReason(thing: Thing): string | null {
    const { structure } = store.get();
    const children = thingChildren(structure, thing.name);
    if (children.length > 1) return text('board.putBack.many');
    const element = children[0];
    if (structure === null || element === undefined) return text('board.putBack.gone');
    const gone =
      thing.origin === undefined
        ? putBackOps(thing, element.id, structure) === null
        : originGone(thing, structure);
    return gone ? text('board.putBack.gone') : null;
  }

  /** Why Use is off for a variant: its request is out of date, applied, gone or not ready. */
  function stateOfUse(mark: Mark): { label: string | null; reason: string | null } {
    const ref = aiControl()?.refOf(variantKey(mark.request, mark.index)) ?? null;
    if (ref?.ready) return { label: ref.label, reason: null };
    return { label: ref?.label ?? null, reason: ref?.reason ?? text('board.variant.stale') };
  }

  /** A variant's label says which of Claude's answers it is. */
  function refresh(view: BoardView): void {
    for (const { thing, figure } of view.things()) {
      if (thing.variant !== undefined) showVariant(figure, stateOfUse(thing.variant).label);
    }
  }

  let hearing = false;
  /** The Claude tab tells when a variant can no longer be used. */
  function hear(): void {
    const control = aiControl();
    if (hearing || control === null) return;
    hearing = true;
    control.onChange(() => {
      const view = attach();
      if (view !== null) refresh(view);
    });
  }

  /** Things one gesture placed, in one request. */
  function place(places: ReadonlyMap<string, Point>): void {
    const ops = [...places].map(([name, at]) => placeOp(name, at.x, at.y));
    if (ops.length > 0) void commit(ops, text('layers.move'), false);
  }

  // Every answer that wrote the board (an edit, an undo, a redo) says its things: the figures
  // follow them, the homes, gaps and renamed anchors the server wrote included.
  store.subscribe((state, previous) => {
    const view = attach();
    hear();
    if (view === null) return;
    if (
      state.structure !== previous.structure ||
      state.requests !== previous.requests ||
      state.edit !== previous.edit
    ) {
      refresh(view);
    }
    const now = state.etags[BOARD_FILE] ?? '';
    if (now === tag) return;
    tag = now;
    // No board file is no thing.
    const things = now === '' ? [] : state.board?.etag === now ? state.board.things : undefined;
    if (things !== undefined) follow(view, things);
  });

  /** What a drop may land in: the page's cards and the things' figures (a thing's frame is wider than its cut). */
  function cardRects(view: BoardView): DOMRect[] {
    const pages = bridge.frames().filter((frame) => view.byFrame(frame) === undefined);
    const things = view.things().map((one) => one.figure);
    return [...pages.map((frame) => frame.element), ...things].map((el) =>
      el.getBoundingClientRect(),
    );
  }

  /** The width of the card the person edits in: the box a new thing takes. */
  const cardWidth = (): number =>
    bridge.cards?.widthOf(bridge.frame) ?? (Number(bridge.frame.element.width) || 0);

  function dropItem(item: Item, point: { x: number; y: number }): boolean {
    const view = attach();
    const made = stageSource(item);
    if (view === null || made === null || store.get().busy) return false;
    const over = document.elementFromPoint(point.x, point.y);
    if (over === null || over.closest('section.stage-canvas') === null) return false;
    if (!overEmptyStage(cardRects(view), point)) return false;
    // The box takes the width of the card the person edits in; the place is read back from where
    // the board draws it, from the top left of the lead card.
    const card = cardWidth();
    const drawn = worldPoint(point, view.lead.element.getBoundingClientRect(), store.get().zoom);
    const at = view.placeAt(drawn, card);
    const taken = view.things().map((one) => one.thing.name);
    // A component from the palette has no width of its own in a page: its box hugs it.
    const thing: Thing = { ...newThing(made.base, taken, at, card), fit: true };
    const label = text('palette.insert', { name: made.base });
    // The component's catalog picture stands at the place until the new thing's frame draws.
    const component = item.kind === 'component' ? item.component.name : null;
    const palette = component === null ? null : getPalette(ctx.slug);
    void commit(dropOnStage(thing, made.source), label, true).then(async (outcome) => {
      const answer = outcome?.outcome === 'applied' ? await palette : null;
      const src = answer?.ok && component ? previewOf(answer.body.previews, component) : null;
      if (src !== null) standIn(view, thing.name, src);
    });
    return true;
  }

  /** A copy of each thing in `names` beside it, all in one request. */
  async function copy(view: BoardView, names: readonly string[]): Promise<void> {
    const { structure } = store.get();
    const things = names.flatMap(
      (name) => view.things().find((one) => one.thing.name === name)?.thing ?? [],
    );
    const sources = await Promise.all(
      things.map(async (thing) => {
        const child = thingChildren(structure, thing.name)[0]?.id;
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
    const hit = boardKey(which, selection, structure);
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
    const { selection, edit, structure } = store.get();
    if (view === null || selection.length < 2 || !allThingRoots(structure, selection)) {
      return false;
    }
    nudges.flush();
    const every = view.boxes();
    const boxes = new Map(
      namesOf(structure, selection).flatMap((name) => {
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
    const { selection, structure } = store.get();
    if (attach() === null || !allThingRoots(structure, selection)) return false;
    nudges.press(namesOf(structure, selection), dx, dy);
    return true;
  }

  const thingNamed = (view: BoardView, name: string) =>
    view.things().find((one) => one.thing.name === name);

  async function putBack(name: string): Promise<boolean> {
    const view = attach();
    const found = view === null ? undefined : thingNamed(view, name);
    const { structure } = store.get();
    if (found === undefined || structure === null) return false;
    // The element it stands in its ancestors (`held`), else the one its root holds.
    const element = found.thing.held ?? thingChildren(structure, name)[0]?.id;
    if (element === undefined) return false;
    if (found.thing.origin !== undefined) {
      // A detached copy goes over its original with the source it holds now, as `copy` reads it.
      const answer = await getSubtree(ctx.slug, element);
      if (!answer?.ok) return false;
      const ops = putBackOrigin(found.thing, answer.body.source);
      return applied(commit(ops, text('board.putBack'), false));
    }
    const ops = putBackOps(found.thing, element, structure);
    return ops !== null && applied(commit(ops, text('board.putBack'), false));
  }

  async function use(name: string): Promise<boolean> {
    const view = attach();
    const mark = view === null ? undefined : thingNamed(view, name)?.thing.variant;
    const control = aiControl();
    if (view === null || mark === undefined || control === null) return false;
    // Every variant of the request goes with the one used: the answer is taken.
    const ops: EditOp[] = view
      .things()
      .filter((one) => one.thing.variant?.request === mark.request)
      .map((one): EditOp => ({ op: 'removeThing', name: one.thing.name }));
    return control.apply(variantKey(mark.request, mark.index), ops);
  }

  function discard(name: string): Promise<boolean> {
    return applied(commit([{ op: 'removeThing', name }], text('board.variant.discard'), false));
  }

  /** The element a variant's request is about, while the structure has it; else `null`. */
  function elementOf(mark: Mark): string | null {
    const { requests, structure } = store.get();
    const id = requests.find((one) => one.id === mark.request)?.elements[0];
    return id !== undefined && structure?.elements.some((one) => one.id === id) ? id : null;
  }

  /** The element a variant thing's request is about, laid over by Compare. */
  function compare(name: string): void {
    const view = attach();
    const found = view === null ? undefined : thingNamed(view, name);
    const mark = found?.thing.variant;
    const element = mark === undefined ? null : elementOf(mark);
    if (found !== undefined && element !== null) compareWithElement(found, element);
  }

  /**
   * Why `act` is off for `thing` now: its place is gone, its request is out of date, or the
   * element to compare with is gone.
   */
  function reasonOf(thing: Thing, act: ThingAct): string | null {
    if (act === 'put-back') return goneReason(thing);
    const mark = thing.variant;
    if (mark === undefined || act === 'discard') return null;
    if (act === 'use') return stateOfUse(mark).reason;
    return elementOf(mark) === null ? text('board.variant.gone') : null;
  }

  function thingActs(selection: readonly string[]): ThingActState[] {
    const view = attach();
    const name = oneThingOf(selection);
    const found = view === null || name === null ? undefined : thingNamed(view, name);
    if (found === undefined) return [];
    return actsOf(found.thing).map((act) => ({ act, reason: reasonOf(found.thing, act) }));
  }

  async function act(which: ThingAct): Promise<boolean> {
    const selection = store.get().selection;
    const name = oneThingOf(selection);
    const state = thingActs(selection).find((one) => one.act === which);
    if (name === null || state === undefined || state.reason !== null) return false;
    if (which === 'put-back') return putBack(name);
    if (which === 'use') return use(name);
    if (which === 'discard') return discard(name);
    compare(name);
    return true;
  }

  function rowStart(): { at: Point; card: number; taken: string[] } | null {
    const view = attach();
    if (view === null) return null;
    const lead = view.lead.element.getBoundingClientRect();
    const pages = bridge.frames().filter((frame) => view.byFrame(frame) === undefined);
    const right = Math.max(
      lead.right,
      ...pages.map((frame) => frame.element.getBoundingClientRect().right),
    );
    const drawn = worldPoint({ x: right, y: lead.top }, lead, store.get().zoom);
    const card = cardWidth();
    return {
      at: view.placeAt({ x: drawn.x + COPY_GAP, y: drawn.y }, card),
      card,
      taken: view.things().map((one) => one.thing.name),
    };
  }

  return {
    dropItem,
    key,
    arrange,
    nudge,
    putBack,
    use,
    discard,
    thingActs,
    act,
    rowStart,
    lay: (ops, label) => commit(ops, label, false),
  };
}
