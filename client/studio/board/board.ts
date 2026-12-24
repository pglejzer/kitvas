// The board on the page (plans 30 and 31): the things a version keeps beside its page lie in the
// canvas's one world beside the width cards, each placed by a transform, so the zoom, Fit and the
// scroll carry them. Each is drawn by a sandboxed frame of the version's own build asked for that
// one thing (`thingAddress`); the frame is in the card list, so the editor reaches it as it reaches
// a width card, and `widthOf` answers the width of the card the thing was made at. A place is from
// the top left of the page at the width the thing was taken at; on other cards `drawnX` keeps it
// beside them (`place.ts`), and the figures follow when the cards change. The server writes the
// things into the page (`data-board`, `draft-stage.ts`) only where the editor can edit, never while
// comparing, for a rework's original or a craft draft.
//
// Plan 31: a label moves every selected thing with it, snapping with guides (`guides.ts`); the
// gaps of a selected row have handles (`gap-handles.ts`); Shift and a drag on the empty board
// picks things by a rectangle (`marquee.ts`). A gesture reads no layout after its press, and the
// board hears its places once, at its end (`onPlaced`). A drag carried past a card's edge moves a
// thing's figure or the spare frame's picture the same way (`carry/`); a figure whose element went
// into a card stays over it until that card shows its new build. The label of a thing that moves
// alone is that carry from its press (`carryLabels`): let go over a card, all it holds goes in.
//
// The board is the editor's: in Preview the figures are hidden and their frames kept, so coming
// back to Edit loads nothing, and the scrolled area holds the cards alone. The area is measured
// again when a thing comes, goes, lies elsewhere or tells another box, never while one is moved.

import type { Thing } from '../../../src/shared/values/board.ts';
import type { FrameMessage } from '../../channel/protocol.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import { thingAddress } from '../canvas/card-rules.ts';
import type { Box, Point, Size } from '../canvas/zoom.ts';
import { type Frame, frameMessage } from '../frames.ts';
import type { SpacingToken } from './arrange/snap.ts';
import type { LabelCarry } from './carry/carry.ts';
import { type BoardCarry, type CarryPart, carryPart, labelMove } from './carry/part.ts';
import { mountGapHandles } from './gap-handles.ts';
import { type Carry, mountGuides } from './guides.ts';
import { mountMarquee } from './marquee.ts';
import { mountMove } from './move.ts';
import { boardData, drawnX, placedX, placeOf, type Span } from './place.ts';
import {
  createThingFigure,
  NO_BOX_MS,
  newChannel,
  type ThingFigure,
  type ThingTexts,
  type ThingView,
} from './thing-view.ts';

export type { ThingView } from './thing-view.ts';

export type BoardView = {
  things(): readonly ThingView[];
  /** Makes the figure and the frame of `thing`; the one there already for a name the board has. */
  add(thing: Thing): ThingView;
  remove(name: string): void;
  /** Keeps `thing`, whose marks (`home`, `variant`) changed, and shows them on its label. */
  update(thing: Thing): void;
  /** Puts a thing at another place (an undo, a redo): its figure moves there, held or not. */
  place(name: string, x: number, y: number): void;
  byFrame(frame: Frame): ThingView | undefined;
  frameOf(name: string): Frame | undefined;
  /** The frame whose top left the places start at. */
  lead: Frame;
  /** The place of a thing taken at a card `card` wide, drawn at `at` from the lead frame (a drop). */
  placeAt(at: Point, card: number): Point;
  /** Every thing's box (as its frame told it) in world pixels, where the board last put it. */
  boxes(): ReadonlyMap<string, Box>;
  /**
   * Puts things at once with their boxes' top lefts at `places` (world pixels, as `boxes` has
   * them) and answers the stored place of each one whose place changed.
   */
  placeDrawn(places: ReadonlyMap<string, Point>): Map<string, Point>;
  /** Hears the things one gesture (a label's drag, a gap handle) placed elsewhere, at its end. */
  onPlaced(listener: (places: ReadonlyMap<string, Point>) => void): void;
  /** A drag carried onto the board moves `part` with the pointer from now on (plan 31). */
  carry(part: CarryPart): BoardCarry;
  /** From now on the drag of a label of a thing that moves alone is the page's carry (`labels`). */
  carryLabels(labels: LabelCarry): void;
  /**
   * Keeps the figure of `name` where it is drawn (over a card its element went into); the answer
   * lets it go: to its place, or away when its thing went meanwhile.
   */
  hold(name: string): () => void;
};

export type BoardDeps = {
  main: HTMLElement;
  /** The frame of the card of the width shown: the places start at its top left. */
  lead: Frame;
  list: CardList;
  canvas: Pick<Canvas, 'zoom' | 'areaFrom' | 'measure' | 'sections'>;
  /** The screen waits for each thing on the page from the start (`draft/opening.ts`). */
  hold(): () => void;
  /** A click on a thing's label picks its root, as a click in its frame picks an element. */
  pick(frame: Frame, name: string, add: boolean): void;
  /** The rectangle touched these things: they join the selection. */
  pickMany(names: readonly string[]): void;
  /** The names of the things whose root is selected. */
  selected(): readonly string[];
  /** Hears every change of the selection. */
  onSelect(listener: () => void): void;
  /** The kit's spacing tokens, which moves and gaps snap to. */
  tokens(): readonly SpacingToken[];
};

type Entry = {
  figure: ThingFigure;
  /** It told a box it could draw at least once. */
  drew: boolean;
  /** The last box it told, so the same one is heard once. */
  last: string;
  /** The size of that box; the thing's box wide and no height until then. */
  size: Size;
  timer: ReturnType<typeof setTimeout>;
  /** Lets the screen show: at the first box, or when the time is up. */
  release: () => void;
  /** Stops the label's drag, for a thing that goes. */
  stop: () => void;
  /** Kept where a carry left it (over the card its element went into), not at its place. */
  held: boolean;
};

const nothing = (): void => undefined;
type BoxMessage = Extract<FrameMessage, { type: 'box' }>;

/** The canvas's world and the board's host in it; `null` on a page the server gave no board. */
function partsOf(main: HTMLElement): { world: HTMLElement; host: HTMLElement } | null {
  const world = main.querySelector<HTMLElement>('[data-canvas="world"]');
  const host = world?.querySelector<HTMLElement>(':scope > [data-board]');
  return world && host ? { world, host } : null;
}

export function mountBoard(deps: BoardDeps): BoardView | undefined {
  const { main, lead, list, canvas } = deps;
  const parts = partsOf(main);
  if (!parts) return undefined;
  // Plain consts, so the functions below keep them non-null.
  const { world, host } = parts;
  const texts: ThingTexts = {
    thing: host.dataset.boardThing ?? '',
    cannot: host.dataset.boardCannot ?? '',
  };
  const entries = new Map<string, Entry>();
  const placed = new Set<(places: ReadonlyMap<string, Point>) => void>();
  /** A gesture moves things: nothing is measured until it ends. */
  let moving = false;
  let following = 0;
  let measuring = 0;
  let tooling = 0;
  let labels: LabelCarry | null = null;

  const editing = (): boolean => main.dataset.mode === 'edit';
  const all = (): Entry[] => [...entries.values()];

  /** An element's top left in the world's own pixels: a layout read, never during a move. */
  function offsetOf(element: HTMLElement): Point {
    let x = 0;
    let y = 0;
    let node: Element | null = element;
    while (node instanceof HTMLElement && node !== world) {
      x += node.offsetLeft;
      y += node.offsetTop;
      node = node.offsetParent;
    }
    return { x, y };
  }

  /** The frames of the width cards shown; the things' frames are no card. */
  function cards(): Frame[] {
    const own = new Set(all().map((entry) => entry.figure.view.frame));
    return list.frames().filter((frame) => !own.has(frame) && frame.element.offsetWidth > 0);
  }

  /** The width cards shown, from the lead frame's top left. */
  function spanOf(at: Point): Span {
    let left = 0;
    let right = lead.element.offsetWidth;
    for (const { element } of cards()) {
      const x = offsetOf(element).x - at.x;
      left = Math.min(left, x);
      right = Math.max(right, x + element.offsetWidth);
    }
    return { left, right };
  }

  let origin = offsetOf(lead.element);
  let span = spanOf(origin);

  /** Where a thing's box lies across, in the world's pixels; its figure is drawn at a whole one. */
  const across = (thing: Thing): number => origin.x + drawnX(thing.x, thing.card, span);

  function position(entry: Entry): void {
    if (entry.held) return;
    const { thing } = entry.figure.view;
    entry.figure.at(Math.round(across(thing)), origin.y + thing.y);
    retool();
  }

  /** The frame of the width shown moved in the world, or the cards grew: the things go with it. */
  function refollow(): boolean {
    const next = offsetOf(lead.element);
    const nextSpan = spanOf(next);
    const same = next.x === origin.x && next.y === origin.y;
    if (same && nextSpan.left === span.left && nextSpan.right === span.right) return false;
    origin = next;
    span = nextSpan;
    for (const entry of all()) position(entry);
    return true;
  }

  /** The area again, once a frame however many things told a box; a move measures once it ends. */
  function measure(): void {
    if (moving || measuring !== 0) return;
    measuring = requestAnimationFrame(() => {
      measuring = 0;
      if (!moving) canvas.measure();
    });
  }

  /** The gap handles again, once a frame and never during a gesture. */
  function retool(): void {
    if (tooling !== 0) return;
    tooling = requestAnimationFrame(() => {
      tooling = 0;
      if (!moving) handles.show();
    });
  }

  /** What a thing shows, its reach included, in the world's pixels: the scrolled area holds it. */
  function shownOf(entry: Entry): Box {
    const { thing } = entry.figure.view;
    const cut = entry.figure.cut();
    return {
      x: across(thing) + cut.left,
      y: origin.y + thing.y + cut.top,
      width: cut.width,
      height: cut.height,
    };
  }

  /** Every thing's box, from its place and the size its frame told: no layout read. */
  function boxes(): Map<string, Box> {
    return new Map(
      all().map(({ figure, size }) => {
        const { thing } = figure.view;
        return [thing.name, { x: across(thing), y: origin.y + thing.y, ...size }] as const;
      }),
    );
  }

  /** The selected things' boxes, in Edit: the gap handles' row. */
  function selectedBoxes(): Map<string, Box> {
    if (!editing()) return new Map();
    const every = boxes();
    return new Map(
      deps.selected().flatMap((name) => {
        const box = every.get(name);
        return box === undefined ? [] : [[name, box] as const];
      }),
    );
  }

  function placeDrawn(places: ReadonlyMap<string, Point>): Map<string, Point> {
    const changed = new Map<string, Point>();
    for (const [name, at] of places) {
      const entry = entries.get(name);
      if (!entry) continue;
      const was = entry.figure.view.thing;
      const place = placeOf(placedX(at.x - origin.x, was.card, span), at.y - origin.y);
      entry.figure.view.thing = { ...was, ...place };
      position(entry);
      if (place.x !== was.x || place.y !== was.y) changed.set(name, place);
    }
    measure();
    return changed;
  }

  function lift(): void {
    moving = true;
    // No frame takes the pointer while things are carried over it.
    world.toggleAttribute('data-moving', true);
    handles.hide();
  }

  function draw(places: ReadonlyMap<string, Point>): void {
    for (const [name, at] of places) entries.get(name)?.figure.at(at.x, at.y);
  }

  /** A gesture ended: what it moved lies at its new place, or where it lay; it is heard once. */
  function drop(names: readonly string[], places: ReadonlyMap<string, Point> | null): void {
    moving = false;
    world.removeAttribute('data-moving');
    if (places === null) {
      for (const name of names) {
        const entry = entries.get(name);
        if (entry) position(entry);
      }
    }
    const changed = places === null ? new Map<string, Point>() : placeDrawn(places);
    refollow();
    measure();
    if (changed.size === 0) return;
    for (const listener of [...placed]) listener(changed);
  }

  /** The thing edits go to is marked, as the edit card is among the width cards. */
  function markEdit(): void {
    const edit = list.edit();
    for (const { figure } of all()) {
      figure.view.figure.toggleAttribute('data-editing', figure.view.frame === edit);
    }
  }

  /** A box the frame told; one of no width says the page cannot draw the thing. */
  function told(entry: Entry, { width, height, reach, ground }: BoxMessage): void {
    entry.release();
    if (width === 0) {
      // A thing that never drew may still be on its way in a build: the time decides.
      if (entry.drew) entry.figure.cannot(true);
      return;
    }
    clearTimeout(entry.timer);
    entry.drew = true;
    entry.figure.cannot(false);
    const key = JSON.stringify([width, height, reach, ground]);
    if (key === entry.last) return;
    entry.last = key;
    entry.size = { width, height };
    entry.figure.told(width, height, reach, ground);
    measure();
    retool();
  }

  const guides = mountGuides(world);
  const carry: Carry = { lift, draw, drop };
  const zoom = (): number => canvas.zoom();
  const tokens = (): readonly SpacingToken[] => deps.tokens();
  const handles = mountGapHandles({
    ...carry,
    layer: guides.layer,
    zoom,
    tokens,
    boxes: selectedBoxes,
  });
  const moves = {
    ...carry,
    zoom,
    tokens,
    boxes,
    guides,
    selected: () => deps.selected(),
    cards: () =>
      cards().map(({ element }) => ({
        ...offsetOf(element),
        width: element.offsetWidth,
        height: element.offsetHeight,
      })),
    sections: () => cards().map((frame) => canvas.sections(frame)),
  };

  function make(thing: Thing, channel: string, waited: boolean): Entry {
    const src = thingAddress(lead.element.src, channel, thing);
    const figure = createThingFigure({ thing, channel, src, texts });
    const { view } = figure;
    const stop = mountMove(figure.label, {
      ...labelMove(thing.name, figure.label, moves, (from) => labels?.(thing.name, from) ?? null),
      click: (add) => deps.pick(view.frame, view.thing.name, add),
    });
    const entry: Entry = {
      figure,
      drew: false,
      last: '',
      size: { width: thing.box, height: 0 },
      // The screen waits no longer for it; whether it can be drawn waits for its page (`loaded`).
      timer: setTimeout(() => entry.release(), NO_BOX_MS),
      release: waited ? deps.hold() : nothing,
      stop,
      held: false,
    };
    view.figure.hidden = !editing();
    entries.set(thing.name, entry);
    position(entry);
    // Appended after the others: no figure already there moves in the DOM.
    host.append(view.figure);
    list.add(view.frame, thing.name);
    return entry;
  }

  // Before any frame is made, so no box of theirs goes unheard.
  window.addEventListener('message', (event) => {
    const heard = frameMessage(
      all().map((entry) => entry.figure.view.frame),
      event,
    );
    if (!heard) return;
    const { frame, message } = heard;
    const entry = all().find((one) => one.figure.view.frame === frame);
    if (entry && message.type === 'box') {
      entry.figure.shows(message.thing);
      told(entry, message);
    }
    if (entry && message.type === 'ready') entry.figure.loaded(() => entry.drew);
  });

  canvas.areaFrom(() => (editing() ? all().map(shownOf) : null));
  list.onChange(() => {
    markEdit();
    // The width handle tells every frame of its drag: the things follow once a frame.
    if (following !== 0) return;
    following = requestAnimationFrame(() => {
      following = 0;
      if (!moving && refollow()) measure();
    });
  });
  // Edit shows the things, Preview hides them and keeps their frames.
  new MutationObserver(() => {
    const on = editing();
    for (const { figure } of all()) figure.view.figure.hidden = !on;
    measure();
    retool();
  }).observe(main, { attributes: true, attributeFilter: ['data-mode'] });
  deps.onSelect(retool);
  const scroll = main.querySelector<HTMLElement>('[data-canvas="scroll"]');
  if (scroll) {
    mountMarquee({
      scroll,
      layer: guides.layer,
      boxes,
      figures: () =>
        all().map(({ figure }) => ({ name: figure.view.thing.name, element: figure.view.figure })),
      pick: (names) => deps.pickMany(names),
    });
  }

  for (const { thing, channel } of boardData(host.dataset.board)) make(thing, channel, true);
  markEdit();
  if (entries.size > 0) measure();

  const views = (): ThingView[] => all().map((entry) => entry.figure.view);
  return {
    things: views,
    add(thing) {
      const found = entries.get(thing.name);
      if (found) return found.figure.view;
      const made = make({ ...thing, ...placeOf(thing.x, thing.y) }, newChannel(), false);
      markEdit();
      measure();
      return made.figure.view;
    },
    remove(name) {
      const entry = entries.get(name);
      if (!entry) return;
      entries.delete(name);
      clearTimeout(entry.timer);
      entry.release();
      entry.stop();
      // A held figure stays drawn until it is let go (`hold`).
      if (!entry.held) entry.figure.view.figure.remove();
      list.remove(entry.figure.view.frame);
      measure();
      retool();
    },
    update(thing) {
      const entry = entries.get(thing.name);
      if (!entry) return;
      entry.figure.view.thing = thing;
      entry.figure.marked(thing);
    },
    place(name, x, y) {
      const entry = entries.get(name);
      if (!entry) return;
      entry.held = false;
      entry.figure.view.thing = { ...entry.figure.view.thing, ...placeOf(x, y) };
      position(entry);
      measure();
    },
    carry: (part) => carryPart(part, { ...moves, origin: () => origin }),
    carryLabels(next) {
      labels = next;
    },
    hold(name) {
      const entry = entries.get(name);
      if (entry) entry.held = true;
      return () => {
        if (!entry?.held) return;
        entry.held = false;
        if (entries.get(name) === entry) position(entry);
        else entry.figure.view.figure.remove();
      };
    },
    byFrame: (frame) => views().find((view) => view.frame === frame),
    frameOf: (name) => entries.get(name)?.figure.view.frame,
    lead,
    placeAt: (at, card) => placeOf(placedX(at.x, card, span), at.y),
    boxes,
    placeDrawn,
    onPlaced(listener) {
      placed.add(listener);
    },
  };
}
