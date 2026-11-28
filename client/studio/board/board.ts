// The board on the page (plan 30): the things a version keeps beside its page lie in the canvas's
// one world beside the width cards, each placed by a transform, so the zoom, Fit and the scroll
// carry them. Each is drawn by a sandboxed frame of the version's own build asked for that one
// thing (`thingAddress`); the frame is in the card list, so the editor reaches it as it reaches a
// width card, and `widthOf` answers the width of the card the thing was made at. A place is from
// the top left of the page at the width the thing was taken at; on other cards `drawnX` keeps it
// beside them (`place.ts`), and the figures follow when the cards change. The server writes the things into the page (`data-board`, `draft-stage.ts`) only
// where the editor can edit, never while comparing, for a rework's original or a craft draft.
//
// The board is the editor's: in Preview the figures are hidden and their frames kept, so coming
// back to Edit loads nothing, and the scrolled area holds the cards alone. The area is measured
// again when a thing comes, goes, lies elsewhere or tells another box, never while one is moved.

import type { Thing } from '../../../src/shared/values/board.ts';
import type { Reach } from '../../channel/protocol.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import { channelOf, thingAddress } from '../canvas/card-rules.ts';
import type { Box, Point } from '../canvas/zoom.ts';
import { type Frame, frameMessage } from '../frames.ts';
import { mountMove } from './move.ts';
import { boardData, drawnX, placedX, placeOf, type Span } from './place.ts';
import {
  createThingFigure,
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
  /** Puts a thing at another place (an undo, a redo): its figure moves, nothing loads. */
  place(name: string, x: number, y: number): void;
  byFrame(frame: Frame): ThingView | undefined;
  /** The frame whose top left the places start at. */
  lead: Frame;
  /** The place of a thing taken at a card `card` wide, drawn at `at` from the lead frame (a drop). */
  placeAt(at: Point, card: number): Point;
  /** Hears a thing the person moved by its label, once, when it is let go somewhere else. */
  onPlaced(listener: (name: string, x: number, y: number) => void): void;
};

export type BoardDeps = {
  main: HTMLElement;
  /** The frame of the card of the width shown: the places start at its top left. */
  lead: Frame;
  list: CardList;
  canvas: Pick<Canvas, 'zoom' | 'areaFrom' | 'measure'>;
  /** The screen waits for each thing on the page from the start (`draft/opening.ts`). */
  hold(): () => void;
  /** A click on a thing's label picks its root, as a click in its frame picks an element. */
  pick(frame: Frame, name: string, add: boolean): void;
};

/** A thing whose frame told no box in this time says it cannot be drawn. */
export const NO_BOX_MS = 4_000;

type Entry = {
  figure: ThingFigure;
  /** It told a box it could draw at least once. */
  drew: boolean;
  /** The last box it told, so the same one is heard once. */
  last: string;
  timer: ReturnType<typeof setTimeout>;
  /** Lets the screen show: at the first box, or when the time is up. */
  release: () => void;
  /** Stops the label's drag, for a thing that goes. */
  stop: () => void;
};

const nothing = (): void => undefined;

/** A channel for a new thing: it only tells the frames of this page apart, nothing secret. */
function newChannel(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return channelOf(bytes);
}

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
  const placed = new Set<(name: string, x: number, y: number) => void>();
  /** A thing is being moved: nothing is measured until it ends. */
  let moving = false;
  let following = 0;
  let measuring = 0;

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

  /** The width cards shown, from the lead frame's top left; the things' frames are no card. */
  function spanOf(at: Point): Span {
    const own = new Set(all().map((entry) => entry.figure.view.frame));
    let left = 0;
    let right = lead.element.offsetWidth;
    for (const frame of list.frames()) {
      const { element } = frame;
      if (own.has(frame) || element.offsetWidth === 0) continue;
      const x = offsetOf(element).x - at.x;
      left = Math.min(left, x);
      right = Math.max(right, x + element.offsetWidth);
    }
    return { left, right };
  }

  let origin = offsetOf(lead.element);
  let span = spanOf(origin);

  /** Where a thing's box lies across, in the world's pixels. */
  const across = (thing: Thing): number => origin.x + drawnX(thing.x, thing.card, span);

  function position(entry: Entry): void {
    const { thing } = entry.figure.view;
    entry.figure.at(across(thing), origin.y + thing.y);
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

  /** What a thing shows, in the world's pixels. */
  function boxOf(entry: Entry): Box {
    const { thing } = entry.figure.view;
    const cut = entry.figure.cut();
    return {
      x: across(thing) + cut.left,
      y: origin.y + thing.y + cut.top,
      width: cut.width,
      height: cut.height,
    };
  }

  /** The thing edits go to is marked, as the edit card is among the width cards. */
  function markEdit(): void {
    const edit = list.edit();
    for (const { figure } of all()) {
      figure.view.figure.toggleAttribute('data-editing', figure.view.frame === edit);
    }
  }

  /** A box the frame told; one of no width says the page cannot draw the thing. */
  function told(entry: Entry, width: number, height: number, reach: Reach): void {
    entry.release();
    if (width === 0) {
      // A thing that never drew may still be on its way in a build: the time decides.
      if (entry.drew) entry.figure.cannot(true);
      return;
    }
    clearTimeout(entry.timer);
    entry.drew = true;
    entry.figure.cannot(false);
    const key = `${width} ${height} ${reach.top} ${reach.right} ${reach.bottom} ${reach.left}`;
    if (key === entry.last) return;
    entry.last = key;
    entry.figure.told(width, height, reach);
    measure();
  }

  /** A move ended or was cancelled: the thing lies where its place says, the area is measured. */
  function settle(entry: Entry): void {
    moving = false;
    world.removeAttribute('data-moving');
    entry.figure.view.figure.removeAttribute('data-moving');
    position(entry);
    refollow();
    canvas.measure();
  }

  function make(thing: Thing, channel: string, waited: boolean): Entry {
    const src = thingAddress(lead.element.src, channel, thing.name, thing.box);
    const figure = createThingFigure({ thing, channel, src, texts });
    const { view } = figure;
    const stop = mountMove(figure.label, {
      zoom: () => canvas.zoom(),
      begin() {
        moving = true;
        // No frame takes the pointer while a thing is carried over it.
        world.toggleAttribute('data-moving', true);
        view.figure.toggleAttribute('data-moving', true);
      },
      step(dx, dy) {
        figure.at(across(view.thing) + dx, origin.y + view.thing.y + dy);
      },
      end(dx, dy) {
        const was = view.thing;
        const drawn = drawnX(was.x, was.card, span) + dx;
        const at = placeOf(placedX(drawn, was.card, span), was.y + dy);
        view.thing = { ...was, ...at };
        settle(entry);
        if (at.x === was.x && at.y === was.y) return;
        for (const listener of [...placed]) listener(was.name, at.x, at.y);
      },
      cancel: () => settle(entry),
      click: (add) => deps.pick(view.frame, view.thing.name, add),
    });
    const entry: Entry = {
      figure,
      drew: false,
      last: '',
      timer: setTimeout(() => {
        entry.release();
        if (!entry.drew) figure.cannot(true);
      }, NO_BOX_MS),
      release: waited ? deps.hold() : nothing,
      stop,
    };
    view.figure.hidden = !editing();
    entries.set(thing.name, entry);
    position(entry);
    // Appended after the others: no figure already there moves in the DOM.
    host.append(view.figure);
    list.add(view.frame);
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
    if (message.type !== 'box') return;
    const entry = all().find((one) => one.figure.view.frame === frame);
    if (entry) told(entry, message.width, message.height, message.reach);
  });

  canvas.areaFrom(() => (editing() ? all().map(boxOf) : []));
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
  }).observe(main, { attributes: true, attributeFilter: ['data-mode'] });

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
      entry.figure.view.figure.remove();
      list.remove(entry.figure.view.frame);
      measure();
    },
    place(name, x, y) {
      const entry = entries.get(name);
      if (!entry) return;
      entry.figure.view.thing = { ...entry.figure.view.thing, ...placeOf(x, y) };
      position(entry);
      measure();
    },
    byFrame: (frame) => views().find((view) => view.frame === frame),
    lead,
    placeAt: (at, card) => placeOf(placedX(at.x, card, span), at.y),
    onPlaced(listener) {
      placed.add(listener);
    },
  };
}
