// The rules of a drag in the frame (ADRs 0059 and 0066), with no DOM: when a press (`press.ts`)
// becomes a drag, what a release posts. `drag.ts` gives it the pointer and the page; a test
// gives it fakes. Points, boxes and slots are viewport pixels of the frame.
//
// A drag of the frame's own pointer that goes past the frame's view is carried (plan 31, CB2):
// the page owns it from there. The frame tells the page where the pointer is (`carry`), shows no
// slot until the pointer is back, and drops nothing itself; the page ends it (`carried`), and when
// it took a move out of the page (`taken`), the frame hides what it dragged until its build. A
// move carries its pressed copy, and a list item past the view goes as a move of its copy (FX4).

import { samePath } from '../../../src/shared/values/paths.ts';
import type { CopyRead } from '../../../src/shared/values/reads.ts';
import type { CopyRef, EditFrameMessage } from '../../channel/edit-protocol.ts';
import type { Carried, CarryPhase, DragSource } from '../../channel/structure-protocol.ts';
import { rectOf } from '../page/rect.ts';
import type { GestureEnd, GestureLog } from './gesture/gesture-log.ts';
import type { Copy, Press } from './press.ts';
import type { ListSlot } from './slots/item-slots.ts';
import { type Box, distance, type Point, type Slot, samePlace } from './slots/slots.ts';

/** A press becomes a drag or a rectangle once the pointer is more than this far, on the screen. */
export const THRESHOLD = 4;

/** `scale`: frame pixels per pixel on the screen, the inverse of the canvas zoom. */
export function passed(start: Point, point: Point, scale = 1): boolean {
  return Math.hypot(point.x - start.x, point.y - start.y) > THRESHOLD * scale;
}

/** Where an element stands: its parent's id (`null` at the top) and that parent's children. */
export type Family = { parent: string | null; row: readonly string[] };

/**
 * One copy of a list item on its way to another place: copy `item` of the elements that carry
 * `id`, which stands at the path `from`.
 */
export type ItemSource = { kind: 'item'; id: string; item: number; from: number[] };

/** What the page offers a dragged item: the place under the pointer, and every list it can go to. */
export type ItemOffer = { slot: ListSlot | null; lists: readonly Box[] };

/** What a rectangle takes: a box per taken copy for the outline, and the copies when asked. */
export type RectTake = { boxes: readonly Box[]; picks(): CopyRef[] };

/** What a session needs around it. */
export type SessionEnv = {
  channel: string;
  post(message: EditFrameMessage): void;
  /** Frame pixels per pixel on the screen: the inverse of the canvas zoom. */
  scale(): number;
  /** Always asked with the one source object of the drag: the slots keep a lookup on it. */
  slot(point: Point, source: DragSource): Slot | null;
  /** The place among the lists of the dragged item under the point. */
  itemSlot(point: Point, source: ItemSource): ItemOffer;
  /** `lists`: the lists a dragged item can go to, each drawn faintly. */
  indicate(slot: Slot | null, lists?: readonly Box[]): void;
  /** The page's scroll offset: a rectangle keeps its first corner on the page while it scrolls. */
  scroll(): Point;
  /** Draws the rectangle and outlines what it would take; `null` takes both away. */
  outline(rect: Box | null, boxes: readonly Box[]): void;
  /** What a rectangle takes. */
  taken(rect: Box): RectTake;
  family(id: string): Family;
  /** A drag (its source) or a rectangle (`null`) began: the threshold is behind. */
  started(source: DragSource | ItemSource | null): void;
  ended(): void;
  /** The optimistic preview of a drop. */
  preview(source: DragSource, slot: Slot): void;
  /** The optimistic preview of a moved item. */
  previewItem(source: ItemSource, slot: ListSlot): void;
  /** What shows of the frame: a drag of its own pointer past it is carried (CB2). */
  view(): Box;
  /** What the pointer had down when it was last heard: its buttons and Alt, which copies. */
  down(): { buttons: number; alt: boolean };
  /** What the pressed copy of `source` and its ancestors had, for a carry's `out` (`readsOf`). */
  reads(source: DragSource): CopyRead[];
  /** Runs `step` before the next paint: a carry tells at most one move a frame. */
  frame(step: () => void): void;
  /** Hears every change of state, and why each gesture ended (`gesture-log.ts`). */
  log?: GestureLog;
};

export type Session = {
  /** A drag or a rectangle runs (a press that has not moved far enough is neither). */
  active(): boolean;
  /** A rectangle is being drawn. */
  drawing(): boolean;
  /** `add`: Shift, Ctrl or Cmd was held, so a rectangle adds to the selection. */
  press(press: Press, point: Point, add: boolean): void;
  /** A drag that starts at once: one the page forwards. */
  begin(source: DragSource, point: Point): void;
  /** Also called again with the same point after a scroll: the slot is another one then. */
  move(point: Point): void;
  release(point: Point): void;
  /**
   * Ends whatever runs with nothing posted. `why` is for the log. A carried drag is cancelled on
   * the page too; when the frame only lost the pointer (`LOST`) it ends there instead.
   */
  cancel(why?: GestureEnd): void;
  /** Something happened under a press or a gesture, which goes on: the log hears of it. */
  note(why: GestureEnd): void;
  /** The pointer of a drag is past the frame's view: the page owns the drag. */
  out(): boolean;
  /**
   * The page's word on a carried drag: dropped, taken out or cancelled there, or the pointer is
   * back. `true` when a running carry was taken out: the frame hides what it dragged.
   */
  carried(how: Carried): boolean;
};

/**
 * A drag. `own`: of the frame's own pointer (a forwarded one is the page's). `out`: that pointer
 * is past the frame's view, where it was last; `null` while it is in. `home`: what a carried drag
 * began as in the page (FX4), which it is again once the pointer is back in the view. `away`: what
 * the drag goes on as past the view, a move of what a carry takes.
 */
type DragState = {
  kind: 'drag';
  source: DragSource;
  own: boolean;
  out: Point | null;
  home?: State;
  away?: DragSource;
};

type State =
  | { kind: 'idle' }
  | { kind: 'pressed'; press: Press; start: Point; origin: Point; add: boolean }
  | DragState
  | { kind: 'item'; source: ItemSource; away: DragSource }
  | { kind: 'rect'; origin: Point; add: boolean; away?: DragSource };

const IDLE: State = { kind: 'idle' };

/** A move of `ids`, with the pressed copy of one: a carry out of the page takes that one. */
function moveOf(ids: readonly string[], { item, path }: Copy): DragSource {
  return {
    kind: 'move',
    ids: [...ids],
    ...(item === undefined ? {} : { item }),
    ...(path === undefined ? {} : { path: [...path] }),
  };
}

/** The frame only lost the pointer: a carried drag ends where it was, the page drops it. */
const LOST: readonly GestureEnd[] = ['blur', 'capture-lost', 'no-buttons'];

/** One gesture at a time. */
export function createSession(env: SessionEnv): Session {
  const head = { kitvas: 1 as const, channel: env.channel };
  let state: State = IDLE;
  /** A `carry` `move` waits for the next frame. */
  let queued = false;
  /** This frame heard a carried drag's release and told the page: the page's word comes next. */
  let told = false;

  function carry(phase: CarryPhase, source: DragSource, at: Point): void {
    // The first message of every carry: the page writes a detached copy from the values.
    const reads = phase === 'out' ? env.reads(source) : [];
    const read = reads.length > 0 ? { reads } : {};
    env.post({ ...head, type: 'carry', phase, source, x: at.x, y: at.y, ...env.down(), ...read });
  }

  function slotFor(source: DragSource, point: Point): Slot | null {
    const slot = env.slot(point, source);
    // Next to itself is no place to go; a copy may lie next to its original.
    if (slot && source.kind === 'move' && !source.copy && source.ids.includes(slot.anchor)) {
      return null;
    }
    return slot;
  }

  /** What the indicator draws for an item's place: the line beside the copy, in its list. */
  function lineOf(source: ItemSource, slot: ListSlot | null): Slot | null {
    return slot && { anchor: source.id, place: slot.place, line: slot.line, box: slot.box };
  }

  /** The rectangle from its first corner, which is kept on the page, to the pointer. */
  function rectTo(origin: Point, point: Point): Box {
    const scroll = env.scroll();
    return rectOf({ x: origin.x - scroll.x, y: origin.y - scroll.y }, point);
  }

  function stays(source: DragSource, slot: Slot): boolean {
    const first = source.kind === 'move' ? source.ids[0] : undefined;
    if (source.kind !== 'move' || source.copy || first === undefined) return false;
    return samePlace(source.ids, slot, env.family(first));
  }

  /** Puts the gesture away: the indicator, the outlines and the dimming leave. */
  function putAway(): State {
    const ending = state;
    state = IDLE;
    if (ending.kind === 'drag' || ending.kind === 'item') env.indicate(null);
    if (ending.kind === 'rect') env.outline(null, []);
    if (ending.kind === 'drag' || ending.kind === 'item' || ending.kind === 'rect') env.ended();
    return ending;
  }

  /** A carried drag ends on the frame's side: the page hears where, and drops it. */
  function tell(source: DragSource, at: Point, why: GestureEnd): void {
    putAway();
    told = true;
    carry('end', source, at);
    env.log?.end(why, true);
  }

  function cancel(why: GestureEnd = 'cancelled'): void {
    const ending = state;
    const out = ending.kind === 'drag' ? ending.out : null;
    if (ending.kind === 'drag' && out && LOST.includes(why)) {
      tell(ending.source, out, why);
      return;
    }
    if (putAway().kind === 'idle') return;
    // The page drops its part of the drag too, and the element shows where it stands.
    if (ending.kind === 'drag' && out) carry('cancel', ending.source, out);
    env.log?.end(why, false);
  }

  /** The pointer of an own drag is past the view: the frame only tells the page where it is. */
  function moveOut(drag: DragState, point: Point): void {
    state = { ...drag, out: point };
    if (drag.out === null) {
      // The page owns the drag from here: no slot in the frame until the pointer is back.
      env.indicate(null);
      carry('out', drag.source, point);
      return;
    }
    if (queued) return;
    queued = true;
    env.frame(() => {
      queued = false;
      if (state.kind === 'drag' && state.out) carry('move', state.source, state.out);
    });
  }

  /** The threshold is behind: the press becomes what `pressOf` said it would. */
  function start(press: Press, origin: Point, add: boolean): void {
    if (press.kind === 'rect') {
      const away = press.out && moveOf([press.out.id], press.out);
      state = { kind: 'rect', origin, add, ...(away ? { away } : {}) };
      env.log?.step('rect');
      env.started(null);
      return;
    }
    // First, so the panels follow the element before it goes anywhere.
    if (press.pick) env.post({ ...head, type: 'pick', ...press.pick, add: false, double: false });
    if (press.kind === 'move') {
      // The pressed copy of one element goes along: a carry out of the page takes that one.
      const source = moveOf(press.ids, press.pick ?? {});
      const away = press.out && moveOf([press.out.id], press.out);
      state = { kind: 'drag', source, own: true, out: null, ...(away ? { away } : {}) };
      env.log?.step('drag');
      env.started(source);
      return;
    }
    const { id, item, from } = press;
    const source: ItemSource = { kind: 'item', id, item, from: [...from] };
    const away = press.out ? moveOf([press.out.id], press.out) : moveOf([id], { item, path: from });
    state = { kind: 'item', source, away };
    env.log?.step('item');
    env.started(source);
  }

  /** The pointer of a carried drag is in the view again: what it was in the page. */
  function inView(drag: DragState): State {
    if (drag.home === undefined) return { ...drag, out: null };
    env.log?.step(drag.home.kind);
    return drag.home;
  }

  function show(point: Point): void {
    if (state.kind === 'drag') env.indicate(slotFor(state.source, point));
    if (state.kind === 'item') {
      const offer = env.itemSlot(point, state.source);
      env.indicate(lineOf(state.source, offer.slot), offer.lists);
    }
  }

  function move(point: Point): void {
    if (state.kind === 'pressed') {
      if (!passed(state.start, point, env.scale())) return;
      start(state.press, state.origin, state.add);
    }
    const outside = distance(point, env.view()) > 0;
    // Past the view a press goes on as a move of what a carry takes, which the page may take out
    // (FX4): a list item's copy, or the selected element that cannot move.
    if (
      (state.kind === 'item' || state.kind === 'drag' || state.kind === 'rect') &&
      state.away &&
      outside
    ) {
      if (state.kind === 'rect') env.outline(null, []);
      state = { kind: 'drag', source: state.away, own: true, out: null, home: state };
      env.log?.step('drag');
    }
    if (state.kind === 'drag' && state.own && outside) {
      moveOut(state, point);
      return;
    }
    if (state.kind === 'drag' && state.out) {
      carry('in', state.source, point);
      state = inView(state);
    }
    show(point);
    if (state.kind === 'rect') {
      const rect = rectTo(state.origin, point);
      env.outline(rect, env.taken(rect).boxes);
    }
  }

  /** The release of a dragged element or of a forwarded drag: its drop, when there is one. */
  function drop(source: DragSource, slot: Slot | null): void {
    if (!slot) {
      env.log?.end('no-slot', false);
      return;
    }
    // A drop where the element already stands changes nothing: no write, no move.
    if (stays(source, slot)) {
      env.log?.end('same-place', false);
      return;
    }
    // Posted first: the write must not depend on the preview going well.
    const at = slot.path === undefined ? {} : { path: [...slot.path] };
    env.post({ ...head, type: 'drop', source, anchor: slot.anchor, place: slot.place, ...at });
    // A place in the list a thing's element goes home to shows with the build (FX4).
    if (slot.path === undefined) env.preview(source, slot);
    env.log?.end('released', true);
  }

  /** The release of a dragged item: its `reorder`, when it has another place now. */
  function dropItem(source: ItemSource, place: ListSlot | null): void {
    if (!place) {
      env.log?.end('no-slot', false);
      return;
    }
    // A drop on its own place changes nothing: no write, no move.
    if (samePath(place.path, source.from)) {
      env.log?.end('same-place', false);
      return;
    }
    const { id, from } = source;
    env.post({ ...head, type: 'reorder', id, from: [...from], to: [...place.path] });
    env.previewItem(source, place);
    env.log?.end('released', true);
  }

  return {
    active: () => state.kind === 'drag' || state.kind === 'item' || state.kind === 'rect',
    drawing: () => state.kind === 'rect',

    press(press, point, add) {
      cancel('new-press');
      const scroll = env.scroll();
      const origin = { x: point.x + scroll.x, y: point.y + scroll.y };
      state = { kind: 'pressed', press, start: point, origin, add };
      env.log?.step('pressed');
    },

    begin(source, point) {
      cancel('new-press');
      state = { kind: 'drag', source, own: false, out: null };
      env.log?.step('drag');
      env.started(source);
      move(point);
    },

    move,

    release(point) {
      const ending = state;
      // Let go past the edge: the page drops it.
      if (ending.kind === 'drag' && ending.out) {
        tell(ending.source, point, 'released');
        return;
      }
      // Read before the gesture is put away, which takes the indicator, outlines and dimming.
      const slot = ending.kind === 'drag' ? slotFor(ending.source, point) : null;
      const place = ending.kind === 'item' ? env.itemSlot(point, ending.source).slot : null;
      const picks = ending.kind === 'rect' ? env.taken(rectTo(ending.origin, point)).picks() : [];
      putAway();
      if (ending.kind === 'drag') drop(ending.source, slot);
      if (ending.kind === 'item') dropItem(ending.source, place);
      if (ending.kind === 'rect') {
        // A rectangle that took nothing still posts: the selection is cleared.
        env.post({ ...head, type: 'rect', picks, add: ending.add });
        env.log?.end('released', true);
      }
      // A press that never moved far enough was a click, which `edit.ts` picks. One let go away
      // from where it began was a drag whose moves were never heard: the log says so.
      if (ending.kind === 'pressed') {
        const lost = passed(ending.start, point, env.scale());
        env.log?.end(lost ? 'no-move' : 'released', !lost);
      }
    },

    cancel,

    note(why) {
      if (state.kind !== 'idle') env.log?.step(state.kind, why);
    },

    out: () => state.kind === 'drag' && state.out !== null,

    carried(how) {
      // The frame ended the drag itself (it holds the pointer): only taken is left to do.
      if (told && state.kind === 'idle') {
        told = false;
        return how === 'taken';
      }
      if (state.kind !== 'drag' || !state.out) return false;
      if (how === 'back') {
        const at = state.out;
        state = inView(state);
        show(at);
        return false;
      }
      putAway();
      // Dropped or taken, the page took the drag; cancelled, it was Esc there.
      const took = how !== 'cancelled';
      env.log?.end(took ? 'released' : 'escape', took);
      return how === 'taken';
    },
  };
}
