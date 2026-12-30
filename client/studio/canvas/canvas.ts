// The canvas of the editor screen (plan 15, task B): zoom from 10 % to 400 %, Fit that follows the
// room, pan, and "zoom to selection". It runs in Preview and in Edit, with or without the editor.
//
// The cards sit in one world (`[data-canvas="world"]`) that is scaled as a whole, so two compared
// cards, and the width cards of stage 4c, share one zoom. Nothing is moved in the DOM: moving an
// iframe reloads it. The sizer has the scaled world's size: the scroller (`[data-canvas="scroll"]`)
// is the only thing that scrolls. The rules are in `zoom.ts`; this file applies them.
//
// Plans 30 and 31: while a board shows (in Edit, and to a guest) the area holds the cards, every
// thing and the view, with room past them (`../board/arrange/area.ts`), measured as a gesture ends.

import type { CanvasFrameMessage, FrameBox, LocatedBox } from '../../channel/canvas-protocol.ts';
import { boardArea } from '../board/arrange/area.ts';
import { spread } from '../board/place.ts';
import type { Frame } from '../frames.ts';
import { emitShellKey, onShellKey } from '../shell/bus.ts';
import type { CardSource } from './card-list.ts';
import { contentCorner, createLocates, sendLocate, sendScrollTo, sendZoom } from './frame-link.ts';
import { mountMinimap } from './minimap.ts';
import { mountPan } from './pan.ts';
import { createSectionAsk } from './sections.ts';
import { mountStrip } from './strip.ts';
import { mountTogether, toTop } from './together.ts';
import { createJumps, type View } from './views.ts';
import {
  anchorScroll,
  type Box,
  centreScroll,
  clampZoom,
  fitZoom,
  fromFramePoint,
  NO_PAD,
  PAD,
  type Placement,
  type Point,
  placeWorld,
  type Size,
  selectionZoom,
  stepZoom,
  unionBox,
  wheelPixels,
  wheelZoom,
} from './zoom.ts';

/** "Every width" waits this long for the cards that are still loading, then zooms to the rest. */
const EVERY_WAIT_MS = 4_000;

export type Canvas = {
  zoom(): number;
  /** Whether the world fits the room's width, so a card grows to both sides (the width handle). */
  centred(): boolean;
  /** Hears every zoom change; returns the way to stop. */
  onZoom(listener: (zoom: number) => void): () => void;
  /** A canvas message of one of the page's frames. */
  hear(frame: Frame, message: CanvasFrameMessage): void;
  /** A frame loaded again: what it held (Space) is gone with its page. */
  frameReady(frame?: Frame): void;
  /** Where "zoom to selection" reads the selected element's id; `undefined` for none. */
  selectionFrom(read: () => string | undefined): void;
  /** "Every width" (spec 4c): zooms so the selection shows in every card; Fit without one. */
  everyWidth(): void;
  /** Reads the boxes the board's things show, in world pixels; `null` while no board shows. */
  areaFrom(read: () => readonly Box[] | null): void;
  /** The board changed: the scrolled area is measured again, and what shows stays in its place. */
  measure(): void;
  /** A box of a frame's viewport in the world's own pixels: a layout read (plan 31). */
  worldBox(frame: Frame, box: FrameBox): Box;
  /** The box of copy `item` (the first without) of an element in `frame`: world px, unscrolled. */
  locate(frame: Frame, id: string, item?: number): Promise<LocatedBox | null>;
  /** The section roots `frame` shows now, in world pixels, cut to the card; none in 300 ms: `[]`. */
  sections(frame: Frame): Promise<readonly Box[]>;
  /** The view: its centre in world pixels, and the zoom. */
  view(): View;
  /** Shows `to`, Fit off; not a jump. */
  go(to: View): void;
  /** Fit, from the cards' top: a jump. */
  fit(): void;
  /** Hears each jump (Fit, zoom to selection, Every width, the minimap, a saved view) first. */
  onJump(listener: (from: View) => void): () => void;
};

/** The answers "Every width" waits for: one `located` from each card. */
type Gathering = {
  request: number;
  id: string;
  waiting: Set<Frame>;
  asked: Set<Frame>;
  boxes: Box[];
  timer: ReturnType<typeof setTimeout>;
};

/** The canvas's three parts; `null` on a page without them. */
function partsOf(main: HTMLElement) {
  const scroll = main.querySelector<HTMLElement>('[data-canvas="scroll"]');
  const sizer = main.querySelector<HTMLElement>('[data-canvas="sizer"]');
  const world = main.querySelector<HTMLElement>('[data-canvas="world"]');
  return scroll && sizer && world ? { scroll, sizer, world } : null;
}

/** `frames`: the page's frames (the current one, and the compared one), which Compare scrolls
 * together; `cards`: every width card, the edit card first (stage 4c). */
export function mountCanvas(
  main: HTMLElement,
  frames: readonly Frame[],
  cards?: CardSource,
): Canvas | undefined {
  const parts = partsOf(main);
  if (!parts) return undefined;
  /** Every frame on the canvas, each once. */
  const all = (): Frame[] => [...new Set([...frames, ...(cards?.frames() ?? [])])];
  let gathering: Gathering | null = null;
  const { scroll, sizer, world } = parts;
  const region = main.querySelector<HTMLElement>('[data-shell="canvas"]') ?? scroll;

  let zoom = 1;
  /** The zoom the world was last drawn at: the scroll the browser holds belongs to it. */
  let drawnZoom = zoom;
  /** Fit follows the room: on until the person picks any other zoom. */
  let fitted = true;
  let place: Placement = { width: 0, height: 0, left: 0, top: 0, centred: true };
  /** Where the cards alone would put the world: Fit scrolls the world back to it. */
  let cardsPlace = place;
  /** The scrolled area in world pixels: the cards alone, or the board's (plan 31). */
  let area: Box = { x: 0, y: 0, width: 0, height: 0 };
  /** Where the board's things are read (plan 30), and what the last draw got. */
  let readThings: () => readonly Box[] | null = () => null;
  let things: readonly Box[] | null = null;
  let readSelection: () => string | undefined = () => undefined;
  let locating = 0;
  const listeners = new Set<(zoom: number) => void>();

  // The scroller's whole box, its scrollbars counted in: they come and go with the zoom, and a
  // room that shrank with them would move the world sideways at that step.
  const room = (): Size => ({ width: scroll.offsetWidth, height: scroll.offsetHeight });
  const worldSize = (): Size => ({ width: world.offsetWidth, height: world.offsetHeight });
  /** While the board shows, the area holds the things and the view (plan 31). */
  const boarded = (): boolean => things !== null;
  /** The room kept free around the cards: none while `<main>` has `data-own`. */
  const pad = () => (main.hasAttribute('data-own') ? NO_PAD : PAD);

  /** The world box the scroller shows, at the zoom and the place it was drawn with. */
  function shown(): Box {
    return {
      x: (scroll.scrollLeft - place.left) / drawnZoom,
      y: (scroll.scrollTop - place.top) / drawnZoom,
      width: scroll.clientWidth / drawnZoom,
      height: scroll.clientHeight / drawnZoom,
    };
  }

  /** Puts the world where the zoom and the room say; on the board the area holds `seen` too. */
  function draw(seen: Box = shown()): void {
    const size = worldSize();
    const own: Box = { x: 0, y: 0, ...size };
    cardsPlace = placeWorld(room(), size, zoom, pad());
    things = readThings();
    if (things !== null) {
      const content = unionBox([own, ...things]) ?? own;
      const { width, height } = room();
      area = boardArea(content, seen, { width: width / zoom, height: height / zoom });
      place = spread(cardsPlace, area, zoom);
    } else {
      area = own;
      place = cardsPlace;
    }
    drawnZoom = zoom;
    sizer.style.width = `${place.width}px`;
    sizer.style.height = `${place.height}px`;
    world.style.transform = `translate(${place.left}px, ${place.top}px) scale(${zoom})`;
    // Captions and the width handle keep their size on the screen (the skin divides by this).
    world.style.setProperty('--canvas-zoom', String(zoom));
    map.draw();
  }

  /** Scrolls so that world point `at` is in the middle of the canvas, at this zoom. */
  function centre(at: Point): void {
    scroll.scrollTo(
      centreScroll(at.x, { zoom, offset: place.left }, scroll.clientWidth),
      centreScroll(at.y, { zoom, offset: place.top }, scroll.clientHeight),
    );
  }

  const view = (): View => ({
    x: (scroll.scrollLeft + scroll.clientWidth / 2 - place.left) / zoom,
    y: (scroll.scrollTop + scroll.clientHeight / 2 - place.top) / zoom,
    zoom,
  });

  /** Shows `to`, its centre in the middle of the canvas; Fit goes off. */
  function go(to: View): void {
    const next = clampZoom(to.zoom);
    const changed = next !== zoom;
    fitted = false;
    zoom = next;
    const width = scroll.clientWidth / zoom;
    const height = scroll.clientHeight / zoom;
    draw({ x: to.x - width / 2, y: to.y - height / 2, width, height });
    centre(to);
    tell(changed);
  }

  const jumps = createJumps({ view, go, canBack: (on) => strip.canBack(on) });
  const pan = mountPan(scroll, main.querySelector<HTMLElement>('[data-canvas="shield"]'), measure);
  const strip = mountStrip(
    main.querySelector<HTMLElement>('[data-dock="zoom"]'),
    {
      step: (direction) => setZoom(stepZoom(zoom, direction)),
      set: (next) => setZoom(next),
      fit,
      top: () => toTop(all(), scroll, place.top - pad().top),
      selection: toSelection,
      hasSelection: () => readSelection() !== undefined,
      back: jumps.back,
      view,
      jump(to) {
        jumps.jumping();
        go(to);
      },
    },
    main.dataset.draft ?? '',
  );
  const map = mountMinimap({
    region,
    scroll,
    world,
    shown: boarded,
    area: () => area,
    things: () => things ?? [],
    view: shown,
    jump: jumps.jumping,
    centre,
    ended: measure,
  });
  const together = mountTogether(main, cards);
  const sections = createSectionAsk();
  const locates = createLocates();

  function tell(changed: boolean): void {
    strip.show(zoom, fitted);
    if (!changed) return;
    for (const frame of all()) sendZoom(frame, zoom);
    for (const listener of [...listeners]) listener(zoom);
  }

  /** A zoom the person picked: Fit goes off. `anchor` (page pixels) is the point that stays still,
   * the middle of the canvas without one. */
  function setZoom(next: number, anchor?: Point): void {
    const to = clampZoom(next);
    const from = zoom;
    fitted = false;
    if (to === from) {
      tell(false);
      return;
    }
    const rect = scroll.getBoundingClientRect();
    const at = anchor
      ? { x: anchor.x - rect.left, y: anchor.y - rect.top }
      : { x: scroll.clientWidth / 2, y: scroll.clientHeight / 2 };
    const before = place;
    const left = scroll.scrollLeft;
    const top = scroll.scrollTop;
    zoom = to;
    draw();
    scroll.scrollLeft = anchorScroll(
      left,
      at.x,
      { zoom: from, offset: before.left },
      { zoom: to, offset: place.left },
    );
    scroll.scrollTop = anchorScroll(
      top,
      at.y,
      { zoom: from, offset: before.top },
      { zoom: to, offset: place.top },
    );
    tell(true);
  }

  /** The room or the world changed size: Fit fits the cards to it and shows them where they would
   * be without the board's things; any other zoom keeps, and so does what shows. */
  function follow(): void {
    const next = fitted ? fitZoom(room(), worldSize(), pad()) : zoom;
    const changed = next !== zoom;
    zoom = next;
    if (!fitted) measure();
    else {
      draw();
      if (place !== cardsPlace) {
        scroll.scrollLeft = place.left - cardsPlace.left;
        scroll.scrollTop = place.top - cardsPlace.top;
      }
    }
    tell(changed);
  }

  /** The area again at the same zoom; the world's corner stays where it was on the screen. */
  function measure(): void {
    const before = place;
    const left = scroll.scrollLeft;
    const top = scroll.scrollTop;
    draw();
    const dx = place.left - before.left;
    const dy = place.top - before.top;
    if (dx !== 0 || dy !== 0) scroll.scrollTo(left + dx, top + dy);
  }

  /** A jump to the cards' top; the area keeps to the view it shows then. */
  function fit(): void {
    jumps.jumping();
    fitted = true;
    follow();
    measure();
    scroll.scrollTop = place.top - pad().top;
  }

  /** Asks the edit card (the current frame) where the selected element is; `located` answers. */
  function toSelection(): void {
    const id = readSelection();
    const frame = cards?.edit() ?? frames.find((item) => item.role === 'current');
    if (id === undefined || !frame) return;
    gathering = null;
    locating += 1;
    sendLocate(frame, locating, id);
  }

  /** A box of a frame's viewport in the world's own pixels. */
  function worldBox(frame: Frame, box: FrameBox): Box {
    const corner = contentCorner(frame, zoom);
    const origin = world.getBoundingClientRect();
    return {
      x: (corner.left - origin.left) / zoom + box.x,
      y: (corner.top - origin.top) / zoom + box.y,
      width: box.width,
      height: box.height,
    };
  }

  function endGathering(): void {
    const done = gathering;
    if (!done) return;
    gathering = null;
    clearTimeout(done.timer);
    const union = unionBox(done.boxes);
    if (union) zoomTo(union);
    else fit();
  }

  /** "Every width": each card scrolls the element into view and answers; one zoom shows them all. */
  function everyWidth(): void {
    const id = readSelection();
    const targets = cards?.frames() ?? [];
    if (id === undefined || targets.length === 0) {
      fit();
      return;
    }
    if (gathering) clearTimeout(gathering.timer);
    locating += 1;
    const asked = new Set(targets.filter((frame) => frame.ready));
    gathering = {
      request: locating,
      id,
      waiting: new Set(targets),
      asked,
      boxes: [],
      timer: setTimeout(endGathering, EVERY_WAIT_MS),
    };
    for (const frame of asked) sendLocate(frame, locating, id);
  }

  /** A card's answer to "Every width"; `null` when the element is not in it at that width. */
  function gathered(frame: Frame, box: Box | null): void {
    const now = gathering;
    if (!now?.waiting.delete(frame)) return;
    // The world moves while cards come: boxes are read when each answer is here.
    if (box) now.boxes.push(worldBox(frame, box));
    if (now.waiting.size === 0) endGathering();
  }

  /** A jump that zooms and scrolls so that `inWorld` fills most of the canvas. */
  function zoomTo(inWorld: Box): void {
    const next = selectionZoom(room(), inWorld);
    if (next === null) return;
    jumps.jumping();
    go({ x: inWorld.x + inWorld.width / 2, y: inWorld.y + inWorld.height / 2, zoom: next });
  }

  // A pinch arrives as a wheel with `ctrlKey`, which the browser's zoom must not take.
  region.addEventListener(
    'wheel',
    (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      const delta = wheelPixels(event.deltaY, event.deltaMode);
      setZoom(wheelZoom(zoom, delta), { x: event.clientX, y: event.clientY });
    },
    { passive: false },
  );
  // A scroll ended: the area holds the view again; a pan (`data-panning`) measures once it ends.
  scroll.addEventListener('scrollend', () => {
    if (boarded() && !scroll.hasAttribute('data-panning')) measure();
  });

  onShellKey((key) => {
    if (key === 'fit') fit();
    else if (key === 'selection') toSelection();
    else if (key === 'actual') setZoom(1);
    else if (key === 'view-back') jumps.back();
  });

  // The skin places the world by the script from here on.
  scroll.setAttribute('data-live', '');
  // The room: a panel or the window was resized. The world: a width, or a card, changed. A panel
  // that folds or opens resizes the room on every frame of its motion (`shell/move.ts`), and the
  // canvas follows each one: the draft glides with the panel, and nothing jumps when the move ends.
  if (typeof ResizeObserver === 'function') {
    const sizes = new ResizeObserver(follow);
    sizes.observe(scroll);
    sizes.observe(world);
  } else {
    window.addEventListener('resize', follow);
  }
  follow();

  return {
    zoom: () => zoom,
    // While Fit is on the cards keep their place by the scroll, as they would alone.
    centred: () => (fitted ? cardsPlace : place).centred,
    onZoom(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    hear(frame, message) {
      switch (message.type) {
        case 'zoom-wheel': {
          const at = fromFramePoint(message, contentCorner(frame, zoom), zoom);
          setZoom(wheelZoom(zoom, message.deltaY), at);
          break;
        }
        case 'space':
          pan.frameSpace(message.down);
          break;
        case 'shell-key':
          emitShellKey(message.key);
          break;
        case 'located':
          if (locates.heard(frame, message.request, message.box)) break;
          if (message.request !== locating) break;
          if (gathering?.request === locating) gathered(frame, message.box);
          // The element is in view in its frame: zoom so that it fills most of the canvas.
          else if (frame.role === 'current' && message.box) zoomTo(worldBox(frame, message.box));
          break;
        case 'scrolled':
          // Compare: the other side follows, at the same share of its own page. The width cards
          // follow each other by section (`together.ts`).
          if (frames.length < 2) together.scrolled(frame, message);
          else if (frames.includes(frame)) {
            for (const other of frames) {
              if (other !== frame) sendScrollTo(other, message.ratio);
            }
          }
          break;
        case 'section-boxes':
          sections.heard(frame, message.request, message.boxes);
          break;
      }
    },
    frameReady(frame) {
      pan.frameSpace(false);
      // A frame that loaded again starts at scale 1.
      for (const one of frame ? [frame] : all()) sendZoom(one, zoom);
      // A card that came for "Every width" is asked once it can answer.
      const now = gathering;
      if (frame && now?.waiting.has(frame) && !now.asked.has(frame)) {
        now.asked.add(frame);
        sendLocate(frame, now.request, now.id);
      }
    },
    selectionFrom(read) {
      readSelection = read;
    },
    everyWidth,
    areaFrom(read) {
      readThings = read;
      // A board with no thing yet has room past the cards too.
      measure();
    },
    measure,
    worldBox,
    locate: (frame, id, item) =>
      locates.ask(frame, id, item).then((box) => box && { ...box, ...worldBox(frame, box) }),
    sections: async (frame) => (await sections.ask(frame)).map((box) => worldBox(frame, box)),
    view,
    go,
    fit,
    onJump: jumps.onJump,
  };
}
