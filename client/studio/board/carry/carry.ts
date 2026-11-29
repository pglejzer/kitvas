// A drag carried past a card's edge (plan 31, part B): the page owns it from there. The frame the
// drag left tells where its pointer is (`carry`), and the page listens to its own pointer too, as
// either side may be the one that hears it; `rules.ts` keeps one carry of both. Over another card
// (or another thing) the drag goes on in that frame, which shows its slot and drops there
// (`../../edit/insert/frame-drop.ts` writes it; with Alt held the card is told a copy, again each
// time Alt changes). Over the board the elements show from the spare frame (`spare.ts`) at the
// pointer and snap as a moved thing does; let go there, the elements come out of the page, a thing
// each, set down as they stood (Alt: a copy), and the picture stays until the first new thing's
// frame draws it; a move's frame hides them at once (`taken`), one copy of a list only when its
// entry leaves the array (FX4, `carriedAs`). A thing's own element moves its thing over the board,
// and over a card it goes into the page, where the thing's figure stays until that card shows the
// new build (a copy: the figure goes back to its place); one whose home is in a list is offered
// that list's places there. Everything is read at the start; then one transform a frame.
//
// `carryPart` is the board's side (`board.ts` wires it): a label's move (`../guides.ts`) on a
// thing's figure or on the spare's picture. Waiting for a frame to draw is `drawn.ts`.

import type { EditFrameMessage } from '../../../channel/edit-protocol.ts';
import type { Carried, DragSource } from '../../../channel/structure-protocol.ts';
import type { Canvas } from '../../canvas/canvas.ts';
import { frameWidth } from '../../canvas/card-list.ts';
import { cardAt, type PageRect } from '../../canvas/card-rules.ts';
import { contentCorner } from '../../canvas/frame-link.ts';
import type { Box, Point } from '../../canvas/zoom.ts';
import { getSubtree } from '../../edit/api.ts';
import {
  boundOf,
  carriedAs,
  homeList,
  outOps,
  sourcesOf,
  thingsOut,
} from '../../edit/board/across.ts';
import type { BoardEditing } from '../../edit/board/board-edit.ts';
import type { EditorContext } from '../../edit/context.ts';
import { dragTo, toFramePoint } from '../../edit/select/forward.ts';
import { text } from '../../edit/texts.ts';
import { toast } from '../../edit/toast.ts';
import { type Frame, sendEdit } from '../../frames.ts';
import type { BoardView } from '../board.ts';
import { moveThings, type ThingMoveDeps } from '../guides.ts';
import { keysOf, type MoveKeys } from '../move.ts';
import { worldPoint } from '../place.ts';
import { drawnBy, waitFor } from './drawn.ts';
import { type CarryEvent, type CarryState, carryStep, type Effect, type Over } from './rules.ts';
import type { Spare } from './spare.ts';

// The board's side.

/** What a carry moves on the board: a thing's figure, or a picture of `box` laid in the world. */
export type CarryPart = { name: string } | { box: Box; picture: HTMLElement };

/** The board's side of a carry; the pointer's way is in world pixels from where it began. */
export type BoardCarry = {
  /** Over the board the box snaps and the guides show; over a card it goes as the pointer does. */
  move(dx: number, dy: number, keys: MoveKeys, board: boolean): void;
  /** Let go over the board (a thing lies there now, `onPlaced`): the box's top left, as `box`. */
  drop(dx: number, dy: number, keys: MoveKeys): Point;
  /** Ended anywhere else: a thing goes back to its place, unless the board holds it. */
  end(): void;
};

/** What the board lends a carry: a label's move, and where the lead frame is in the world. */
export type BoardCarryDeps = ThingMoveDeps & { origin(): Point };

/** The name a picture moves under: no thing has it. */
const PICTURE = '';
/** Over a card the box goes as the pointer does. */
const FREE: MoveKeys = { free: true, axis: false };

/** `part.box` and the top left `drop` answers are from the lead frame's top left (world pixels). */
export function carryPart(part: CarryPart, deps: BoardCarryDeps): BoardCarry {
  const name = 'name' in part ? part.name : PICTURE;
  const shown = 'box' in part ? part : null;
  const origin = deps.origin();
  const from = shown && { ...shown.box, x: shown.box.x + origin.x, y: shown.box.y + origin.y };
  let board = true;
  let at: Point = { x: 0, y: 0 };
  const lay = (to: Point): void => {
    if (shown) shown.picture.style.transform = `translate(${to.x}px, ${to.y}px)`;
  };
  const engine = moveThings(name, {
    ...deps,
    selected: () => [],
    boxes: () => (from ? new Map<string, Box>([...deps.boxes(), [PICTURE, from]]) : deps.boxes()),
    draw(places) {
      const to = places.get(PICTURE);
      if (to) lay(to);
      else deps.draw(places);
    },
    drop(names, places) {
      const to = places?.get(name);
      if (to) at = { x: to.x - origin.x, y: to.y - origin.y };
      // A picture is no thing: the board only takes its gesture back.
      if (shown) deps.drop([], null);
      else deps.drop(names, places);
    },
    guides: {
      show: (snap) => (board ? deps.guides.show(snap) : deps.guides.clear()),
      clear: () => deps.guides.clear(),
    },
  });
  engine.begin();
  if (from) lay(from);
  return {
    move(dx, dy, keys, over) {
      board = over;
      engine.step(dx, dy, over ? keys : FREE);
    },
    drop(dx, dy, keys) {
      engine.end(dx, dy, keys);
      return at;
    },
    end: () => engine.cancel(),
  };
}

// The page's side.

/** The frame's word on a drag past its edge (CB2). */
export type CarryMessage = Extract<EditFrameMessage, { type: 'carry' }>;

export type Carry = {
  /** A `carry` of any frame on the canvas: a card's or a thing's. */
  hear(frame: Frame, message: CarryMessage): void;
};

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

/** One carry, from the frame's `out` to its end. */
type Run = {
  state: CarryState;
  source: Frame;
  drag: Extract<DragSource, { kind: 'move' }>;
  ids: readonly string[];
  /** The thing whose element it is: its figure goes with the pointer. */
  thing: string | null;
  /** That element's home is in a list: the list's root, whose places a card offers (FX4). */
  list: string | undefined;
  /** A part of a list that stays in the page while a copy of it goes (`carriedAs`, FX4). */
  stays: boolean;
  zoom: number;
  /** The source frame's corner on the page: its points are in its own pixels. */
  corner: { left: number; top: number };
  /** Where the carry began on the page, and from the lead frame's top left in world pixels. */
  start: Point;
  lead: Point;
  targets: Target[];
  board: BoardCarry | null;
  /** Where each carried element stands in its card. */
  boxes: Promise<(Box | null)[]>;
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
   * which the history sends only to the edit card, and that may be another card.
   */
  async function takeOut(now: Run, at: Point): Promise<void> {
    const { structure } = ctx.store.get();
    let applied = false;
    // A part of a table or of a drawing draws only inside it: nothing is written, the note says why.
    const bound = structure && boundOf(now.ids, structure);
    if (bound) toast(ctx.main, text(`board.bound.${bound}`));
    if (structure !== null && !bound) {
      const things = thingsOut({
        ids: now.ids,
        boxes: await now.boxes,
        at,
        card: widthOf(now.source),
        copy: now.copy,
        path: now.drag.path,
        structure,
        taken: view.things().map((one) => one.thing.name),
        placeAt: (point, card) => view.placeAt(point, card),
      });
      // A copy carries each element's code and the file its class rules are in.
      const answers = now.copy
        ? await Promise.all(now.ids.map((id) => getSubtree(ctx.slug, id)))
        : [];
      const ops = outOps(now.ids, things, now.copy, sourcesOf(answers), now.drag.path);
      const count = now.ids.length;
      const label = text(now.copy ? 'board.copy.label' : 'board.out.label', { count });
      const written = ops.length > 0 ? await deps.editing.lay(ops, label) : null;
      applied = written?.outcome === 'applied';
      const [first] = things;
      if (applied && first) await drawnBy(view.frameOf(first.name));
    }
    if (!applied && !now.copy && !now.stays) sendEdit(now.source, { type: 'drop-back' });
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
    if (copy === now.copy) return;
    now.copy = copy;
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

  function start(frame: Frame, message: CarryMessage): void {
    const { source: drag } = message;
    const [first] = drag.kind === 'move' ? drag.ids : [];
    if (drag.kind !== 'move' || first === undefined) return;
    const { zoom: read, structure } = ctx.store.get();
    const zoom = read > 0 ? read : 1;
    const corner = contentCorner(frame, zoom);
    const at = { x: corner.left + message.x * zoom, y: corner.top + message.y * zoom };
    const placed = view.byFrame(frame);
    const thing = placed?.thing.name ?? null;
    turns += 1;
    const now: Run = {
      state: { phase: 'carrying', source: drag, from: frame.channel, over: { kind: 'source' }, at },
      source: frame,
      drag,
      ids: drag.ids,
      thing,
      list: placed && structure ? homeList(placed.thing, structure) : undefined,
      stays: structure !== null && carriedAs(first, drag.path, structure) === 'copy',
      zoom,
      corner,
      start: at,
      lead: worldPoint(at, view.lead.element.getBoundingClientRect(), zoom),
      targets: targetsOf(frame, zoom),
      board: null,
      boxes: Promise.resolve([]),
      keys: { free: false, axis: false },
      copy: message.alt,
      queued: null,
      frame: 0,
      stop: new AbortController(),
      turn: turns,
    };
    run = now;
    listen(now);
    if (thing !== null) {
      // The thing's frame lets go and gives the keys back: its figure goes with the pointer now.
      send(frame, 'dropped');
      frame.element.blur();
      now.board = view.carry({ name: thing });
    } else {
      // Its frame may still hold the pointer: it keeps taking it while the other frames do not.
      frame.element.toggleAttribute('data-carried', true);
      const shown = spare.show(widthOf(frame), drag.ids, drag.item);
      // `locate` finds the first copy of an id: one copy of a list is as big as its picture.
      now.boxes =
        drag.item === undefined
          ? Promise.all(drag.ids.map((id) => deps.canvas.locate(frame, id)))
          : shown.then((size) => [size && { x: 0, y: 0, ...size }]);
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
