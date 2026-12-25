// A drag carried past a card's edge (plan 31, part B): the page owns it from there. The frame the
// drag left tells where its pointer is (`carry`), and the page listens to its own pointer too, as
// either side may be the one that hears it; `rules.ts` keeps one carry of both. Over another card
// (or another thing) the drag goes on in that frame, which shows its slot and drops there
// (`../../edit/insert/frame-drop.ts` writes it; with Alt held the card is told a copy, again each
// time Alt changes). Over the board the elements show from the spare frame (`spare.ts`) at the
// pointer and snap as a moved thing does; let go there, the elements come out of the page, a thing
// each, set down as they stood (Alt: a copy), and the picture stays until the first new thing's
// frame draws it (one that cannot draw alone is undone, `drawnOrBack`); a move's frame hides them
// at once (`taken`), one copy of a list only when its
// entry leaves the array (FX4, `carriedAs`). A thing's own element moves its thing over the board,
// and over a card it goes into the page, where the thing's figure stays until that card shows the
// new build (a copy: the figure goes back to its place); one whose home is in a list is offered
// that list's places there. Everything is read at the start; then one transform a frame.
//
// A thing's label dragged alone is such a carry from the label's press (`fromLabel`, which the
// board calls through `carryLabels`), of everything the thing's root holds, in order, from the
// thing's frame, which had no drag and is told nothing. It goes into a card only, never into
// another thing, and the label's end or Esc (`LabelRun`) ends it. The board's side is `part.ts`;
// waiting for a frame to draw is `drawn.ts`.

import type { CopyRead } from '../../../../src/shared/values/reads.ts';
import type { LocatedBox } from '../../../channel/canvas-protocol.ts';
import type { EditFrameMessage } from '../../../channel/edit-protocol.ts';
import type { Carried, DragSource } from '../../../channel/structure-protocol.ts';
import type { Canvas } from '../../canvas/canvas.ts';
import { frameWidth } from '../../canvas/card-list.ts';
import { cardAt, type PageRect } from '../../canvas/card-rules.ts';
import { contentCorner } from '../../canvas/frame-link.ts';
import type { Point } from '../../canvas/zoom.ts';
import {
  carriedAs,
  homeList,
  isFixed,
  outOps,
  readsUnder,
  thingsOut,
} from '../../edit/board/across.ts';
import type { BoardEditing } from '../../edit/board/board-edit.ts';
import { thingChildren } from '../../edit/board/board-ops.ts';
import type { EditorContext } from '../../edit/context.ts';
import { dragTo, toFramePoint } from '../../edit/select/forward.ts';
import { sayDone } from '../../edit/structure/refusal-note.ts';
import { text } from '../../edit/texts.ts';
import { type Frame, sendEdit } from '../../frames.ts';
import type { BoardView } from '../board.ts';
import { keysOf, type MoveKeys } from '../move.ts';
import { worldPoint } from '../place.ts';
import { drawnOrBack, waitFor } from './drawn.ts';
import type { BoardCarry, LabelRun } from './part.ts';
import { type CarryEvent, type CarryState, carryStep, type Effect, type Over } from './rules.ts';
import type { Spare } from './spare.ts';

/** The frame's word on a drag past its edge (CB2). */
export type CarryMessage = Extract<EditFrameMessage, { type: 'carry' }>;

export type Carry = {
  /** A `carry` of any frame on the canvas: a card's or a thing's. */
  hear(frame: Frame, message: CarryMessage): void;
};

/**
 * The page's carry of a drag of the label of the thing `name`, pressed at `from` (page pixels);
 * `null` out of Edit, or for a thing that holds nothing.
 */
export type LabelCarry = (name: string, from: Point) => LabelRun | null;

export type CarryDeps = {
  /** The editor: its cards (`bridge`), its zoom and structure (`store`), its slug. */
  ctx: EditorContext;
  view: BoardView;
  /** Where the carried elements stand in their card, so several are set down as they stood. */
  canvas: Pick<Canvas, 'locate'>;
  spare: Spare;
  /** The board's requests, which its figures follow. */
  editing: Pick<BoardEditing, 'lay'>;
};

/** A frame a carry can go into, its box on the page and its own corner, read at the start. */
type Target = { frame: Frame; rect: PageRect; corner: { left: number; top: number } };

/** One carry, from the frame's `out` (or a label's press) to its end. */
type Run = {
  state: CarryState;
  source: Frame;
  drag: Extract<DragSource, { kind: 'move' }>;
  ids: readonly string[];
  /** The thing whose elements it carries: its figure goes with the pointer. */
  thing: string | null;
  /** That element's home is in a list: the list's root, whose places a card offers (FX4). */
  list: string | undefined;
  /** A part of a list that stays in the page while a copy of it goes (`carriedAs`, FX4). */
  stays: boolean;
  /** Drawn once per item, with no list named around it: it can only be copied, never moved. */
  part: boolean;
  /** What the pressed copy's props had, as its frame's `out` said (`copy-reads.ts`). */
  reads: readonly CopyRead[];
  zoom: number;
  /** The source frame's corner on the page: its points are in its own pixels. */
  corner: { left: number; top: number };
  /** Where the carry began on the page, and from the lead frame's top left in world pixels. */
  start: Point;
  lead: Point;
  targets: Target[];
  board: BoardCarry | null;
  /** Where each carried element stands in its card. */
  boxes: Promise<(LocatedBox | null)[]>;
  keys: MoveKeys;
  copy: boolean;
  /** The last move, drawn in the next frame. */
  queued: CarryEvent | null;
  frame: number;
  stop: AbortController;
  /** Counts the carries: an older one leaves the spare to a newer one. */
  turn: number;
};

const isMove = (event: CarryEvent): boolean =>
  event.kind === 'frame-move' || event.kind === 'page-move';

/**
 * What a card is told the carry brings: with Alt held a copy, which that card's drop says; a
 * thing's element whose home is in a list, that list (Put back by a drag, FX4).
 */
const sourceOf = ({ copy, drag, list }: Run): DragSource =>
  copy ? { ...drag, copy: true } : list === undefined ? drag : { ...drag, list };

export function mountCarry(deps: CarryDeps): Carry {
  const { ctx, view, spare } = deps;
  let run: Run | null = null;
  let turns = 0;

  // The spare frame shows the build the cards show: it loads when editing starts and after each.
  if (ctx.store.get().on) spare.load();
  ctx.store.subscribe((state, previous) => {
    if (state.on && (!previous.on || state.builds !== previous.builds)) spare.load();
  });

  const send = (frame: Frame, how: Carried): void => sendEdit(frame, { type: 'carried', how });
  const widthOf = (frame: Frame): number => ctx.bridge.cards?.widthOf(frame) ?? frameWidth(frame);

  /** The editor's zoom, read at a carry's start. */
  function zoomNow(): number {
    const { zoom } = ctx.store.get();
    return zoom > 0 ? zoom : 1;
  }

  /** The cards and the things a carry from `source` can go into, things first (they lie above). */
  function targetsOf(source: Frame, zoom: number): Target[] {
    const own = view.byFrame(source);
    const frames = ctx.bridge.frames();
    const things = frames.filter((frame) => view.byFrame(frame) !== undefined);
    const cards = frames.filter((frame) => view.byFrame(frame) === undefined);
    return [...things, ...cards].flatMap((frame) => {
      const thing = view.byFrame(frame);
      if (own !== undefined && thing === own) return [];
      // A thing's frame is wider than what shows of it: its figure is the box.
      const rect = (thing?.figure ?? frame.element).getBoundingClientRect();
      return rect.width > 0 ? [{ frame, rect, corner: contentCorner(frame, zoom) }] : [];
    });
  }

  function overOf(now: Run, point: Point): Over {
    const hit = cardAt(now.targets, (one) => one.rect, point);
    if (hit === undefined) return { kind: 'board' };
    return hit.frame === now.source
      ? { kind: 'source' }
      : { kind: 'card', channel: hit.frame.channel };
  }

  /** The board's side goes where the carry is now. */
  function follow(now: Run): void {
    if (run !== now || now.state.phase !== 'carrying' || now.board === null) return;
    const { at, over } = now.state;
    const dx = (at.x - now.start.x) / now.zoom;
    const dy = (at.y - now.start.y) / now.zoom;
    now.board.move(dx, dy, now.keys, over.kind === 'board');
  }

  /**
   * The elements out of the page; the picture stays until the first new thing draws. Nothing
   * written, the frame the move left shows them again, as after an in-frame drop: `drop-back`,
   * which the history sends only to the edit card, and that may be another card. A move the server
   * refuses (a part reads what only its place gives it, as a prop of a helper) goes out as a copy
   * with the values the page drew, and its original stays.
   */
  async function takeOut(now: Run, at: Point): Promise<void> {
    const { structure } = ctx.store.get();
    let applied = false;
    let refused = false;
    if (structure !== null) {
      const boxes = await now.boxes;
      const lay = async (copy: boolean) => {
        const things = thingsOut({
          ids: now.ids,
          boxes,
          at,
          card: widthOf(now.source),
          copy,
          path: now.drag.path,
          structure,
          taken: view.things().map((one) => one.thing.name),
          placeAt: (point, card) => view.placeAt(point, card),
        });
        // Each copy keeps the values of its own element and of what is inside it; each element,
        // those of its ancestors, which its thing stands it in.
        const reads = readsUnder(now.ids, now.reads, structure, refused);
        const ops = outOps(now.ids, things, copy, now.drag.path, reads);
        const count = now.ids.length;
        const label = text(copy ? 'board.copy.label' : 'board.out.label', { count });
        const written = ops.length > 0 ? await deps.editing.lay(ops, label) : null;
        return { first: things[0], ops, outcome: written?.outcome };
      };
      let laid = await lay(now.copy);
      refused = !now.copy && laid.outcome === 'refused';
      if (refused) laid = await lay(true);
      applied = laid.outcome === 'applied';
      if (applied && (now.part || refused)) sayDone(ctx.main, text('lists.done.copyOut'));
      // One that cannot draw alone comes back at once, with the note why.
      if (applied && laid.first) {
        await drawnOrBack(ctx, view.frameOf(laid.first.name), boxes[0] ?? null, laid.ops);
      }
    }
    if ((!applied || refused) && !now.copy && !now.stays) {
      sendEdit(now.source, { type: 'drop-back' });
    }
    if (now.turn === turns) spare.hide();
  }

  /** The carry ended: what it moved lies where it was let go, or goes back. */
  function finish(now: Run, effect: Exclude<Effect, { kind: 'forward' }>): void {
    run = null;
    now.stop.abort();
    if (now.frame !== 0) cancelAnimationFrame(now.frame);
    now.source.element.removeAttribute('data-carried');
    const { board, thing, source } = now;
    if (effect.kind === 'drop-board') {
      const dx = (effect.at.x - now.start.x) / now.zoom;
      const dy = (effect.at.y - now.start.y) / now.zoom;
      const at = board ? board.drop(dx, dy, now.keys) : { x: now.lead.x + dx, y: now.lead.y + dy };
      if (thing !== null) return;
      // A move leaves the page at once: its frame hides the elements until the build.
      send(source, now.copy || now.stays ? 'dropped' : 'taken');
      void takeOut(now, at);
      return;
    }
    const channel = effect.kind === 'drop-card' ? effect.channel : null;
    const into = now.targets.find((one) => one.frame.channel === channel)?.frame;
    // A copy leaves the thing where it lies: its figure goes back to its place.
    if (thing !== null && into && !now.copy) {
      // Its figure stays over the card until the card shows the element (`frame-drop.ts` writes).
      const release = view.hold(thing);
      void waitFor(into, (message) => message.type === 'ready').then(release);
    }
    board?.end();
    if (thing !== null) return;
    spare.hide();
    send(source, into ? 'dropped' : effect.kind === 'back' ? 'back' : 'cancelled');
  }

  function act(now: Run, effect: Effect, at: Point): void {
    if (effect.kind !== 'forward') {
      finish(now, effect);
      return;
    }
    const target = now.targets.find((one) => one.frame.channel === effect.channel);
    if (!target) return;
    const point = toFramePoint(at, target.corner, now.zoom);
    const carried = effect.phase === 'start' ? sourceOf(now) : null;
    dragTo(ctx, target.frame, effect.phase, point, carried);
  }

  /**
   * Alt went down or up: over a card the drag starts there again as what it is now, a move or a
   * copy, so that card's drop says which.
   */
  function copying(now: Run, copy: boolean): void {
    const next = copy || now.part;
    if (next === now.copy) return;
    now.copy = next;
    const { state } = now;
    if (state.phase !== 'carrying' || state.over.kind !== 'card') return;
    act(now, { kind: 'forward', channel: state.over.channel, phase: 'start' }, state.at);
  }

  function apply(now: Run, event: CarryEvent): void {
    if (run !== now || now.state.phase !== 'carrying') return;
    // A drag message goes at the move's own point, and at the last point at the end.
    const at = isMove(event) ? { x: event.x, y: event.y } : now.state.at;
    const step = carryStep(now.state, event, (point) => overOf(now, point));
    now.state = step.state;
    for (const effect of step.effects) act(now, effect, at);
    if (isMove(event)) follow(now);
  }

  function flush(now: Run): void {
    const move = now.queued;
    now.queued = null;
    if (move) apply(now, move);
  }

  /** A move is drawn once a frame; an end comes after the last move. */
  function heard(now: Run, event: CarryEvent): void {
    if (!isMove(event)) {
      flush(now);
      apply(now, event);
      return;
    }
    now.queued = event;
    if (now.frame !== 0) return;
    now.frame = requestAnimationFrame(() => {
      now.frame = 0;
      flush(now);
    });
  }

  /** The page's own pointer and keys, while the carry runs. */
  function listen(now: Run): void {
    const options = { capture: true, signal: now.stop.signal };
    const pointer = (event: PointerEvent, kind: CarryEvent['kind']): void => {
      now.keys = keysOf(event);
      copying(now, event.altKey);
      heard(now, { kind, x: event.clientX, y: event.clientY });
    };
    window.addEventListener(
      'pointermove',
      (event) => pointer(event, (event.buttons & 1) === 0 ? 'no-buttons' : 'page-move'),
      options,
    );
    window.addEventListener('pointerup', (event) => pointer(event, 'page-up'), options);
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        // Esc ends the carry and nothing else: the selection stays.
        event.preventDefault();
        event.stopImmediatePropagation();
        heard(now, { kind: 'escape', x: 0, y: 0 });
      },
      options,
    );
  }

  /** A carry out of `frame` from `at` on the page, listening from now on; no board's side yet. */
  function open(
    frame: Frame,
    at: Point,
    how: Pick<Run, 'drag' | 'copy' | 'stays' | 'part' | 'reads' | 'zoom' | 'targets'>,
  ): Run {
    const { drag, zoom } = how;
    const { structure } = ctx.store.get();
    const placed = view.byFrame(frame);
    turns += 1;
    const now: Run = {
      ...how,
      state: { phase: 'carrying', source: drag, from: frame.channel, over: { kind: 'source' }, at },
      source: frame,
      ids: drag.ids,
      thing: placed?.thing.name ?? null,
      list: placed && structure ? homeList(placed.thing, structure) : undefined,
      corner: contentCorner(frame, zoom),
      start: at,
      lead: worldPoint(at, view.lead.element.getBoundingClientRect(), zoom),
      board: null,
      boxes: Promise.resolve([]),
      keys: { free: false, axis: false },
      queued: null,
      frame: 0,
      stop: new AbortController(),
      turn: turns,
    };
    run = now;
    listen(now);
    return now;
  }

  function start(frame: Frame, message: CarryMessage): void {
    const { source: drag } = message;
    const [first] = drag.kind === 'move' ? drag.ids : [];
    if (drag.kind !== 'move' || first === undefined) return;
    const { structure, tree } = ctx.store.get();
    const zoom = zoomNow();
    const corner = contentCorner(frame, zoom);
    const at = { x: corner.left + message.x * zoom, y: corner.top + message.y * zoom };
    const how = structure === null ? 'move' : carriedAs(first, drag.path, structure);
    const stays = how === 'copy';
    // A move of what is drawn many times, no list named around it, would take it out of every one;
    // an element that cannot move (the server refuses it) can only leave as a copy.
    const part =
      how === 'move' &&
      drag.ids.some(
        (id) =>
          (tree.find((node) => node.id === id)?.count ?? 0) > 1 ||
          (structure !== null && isFixed(id, structure)),
      );
    const targets = targetsOf(frame, zoom);
    const copy = message.alt || part;
    const reads = message.reads ?? [];
    const now = open(frame, at, { drag, copy, stays, part, reads, zoom, targets });
    if (now.thing !== null) {
      // The thing's frame lets go and gives the keys back: its figure goes with the pointer now.
      send(frame, 'dropped');
      frame.element.blur();
      now.board = view.carry({ name: now.thing });
    } else {
      // Its frame may still hold the pointer: it keeps taking it while the other frames do not.
      frame.element.toggleAttribute('data-carried', true);
      const shown = spare.show(widthOf(frame), drag.ids, drag.item);
      // Measured in the card it was pressed in, the pressed copy: the spare that draws the picture
      // loads the build again after each build, and tells nothing until it has.
      now.boxes = Promise.all(drag.ids.map((id) => deps.canvas.locate(frame, id, drag.item)));
      void shown.then((size) => {
        if (run !== now) return;
        const box = { ...now.lead, width: size?.width ?? 0, height: size?.height ?? 0 };
        now.board = view.carry({ box, picture: spare.picture });
        follow(now);
      });
    }
    // At once: over another card the drag goes on there from the edge.
    apply(now, { kind: 'frame-move', ...at });
  }

  /** The drag of a thing's label (`LabelCarry`): every child of its root, out of its frame. */
  function fromLabel(name: string, from: Point): LabelRun | null {
    const { on, structure } = ctx.store.get();
    const frame = view.frameOf(name);
    // A thing that stands its element in its ancestors (`held`) gives that element alone.
    const held = view.things().find((one) => one.thing.name === name)?.thing.held;
    const ids = held === undefined ? thingChildren(structure, name).map((one) => one.id) : [held];
    if (!on || frame === undefined || ids.length === 0) return null;
    const zoom = zoomNow();
    // Over another thing it lies on the board as it did: only a card takes it in.
    const targets = targetsOf(frame, zoom).filter((one) => view.byFrame(one.frame) === undefined);
    const drag = { kind: 'move' as const, ids };
    const now = open(frame, from, {
      drag,
      copy: false,
      stays: false,
      part: false,
      reads: [],
      zoom,
      targets,
    });
    now.board = view.carry({ name });
    apply(now, { kind: 'frame-move', ...from });
    return {
      end: () => heard(now, { kind: 'page-up', ...from }),
      cancel: () => heard(now, { kind: 'escape', ...from }),
    };
  }

  // A thing's label dragged alone is the page's carry from here on.
  view.carryLabels(fromLabel);
  return {
    hear(frame, message) {
      const now = run;
      if (now === null) {
        if (message.phase === 'out') start(frame, message);
        return;
      }
      // A thing's frame let go at the start; another frame's words are no part of this carry.
      if (frame !== now.source || now.thing !== null) return;
      copying(now, message.alt);
      const x = now.corner.left + message.x * now.zoom;
      const y = now.corner.top + message.y * now.zoom;
      const kind =
        message.phase === 'end'
          ? 'frame-end'
          : message.phase === 'cancel'
            ? 'escape'
            : 'frame-move';
      heard(now, { kind, x, y });
    },
  };
}
