// The people of a shared draft on a canvas, the same on the host's draft page and a guest's: what
// the frames are told and what they say back, this page's pointer on its way out, and the others'
// pointers over the empty board. The layer scrolls with the canvas and takes no press.

import type {
  ElementRef,
  HostMessage,
  Place,
  RoomMessage,
} from '../../../src/shared/values/share.ts';
import { pointerNode } from '../../frame/people/pointer.ts';
import { worldPoint } from '../board/place.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import { contentCorner } from '../canvas/frame-link.ts';
import { widthCards } from '../canvas/together.ts';
import { type Frame, frameMessage, peopleMessage, sendPeople } from '../frames.ts';
import { swapPorts } from '../live/swap/page-ports.ts';
import { createPeople, type Spot } from './people.ts';
import { createPointers } from './pointers.ts';
import { createShowWhere } from './show-where.ts';

/** What a page says of its own pointer and selection, the host's or a guest's. */
export type Move = Extract<HostMessage, { type: 'pointer' | 'select' }>;

export type OnCanvas = {
  hear(message: RoomMessage): void;
  /** The line is lost, or open again with nothing heard yet. */
  health(state: 'open' | 'lost'): void;
  /** What this page selects; said when it changed. */
  select(element: ElementRef | null): void;
  /** Goes to where somebody is: `false` when there is nothing to show. */
  show(who: string): Promise<boolean>;
  /** Selects the element as a click does and brings it into view. */
  go(element: ElementRef): void;
  end(): void;
};

export function mountOnCanvas(io: {
  main: HTMLElement;
  lead: Frame;
  list: CardList;
  canvas: Pick<Canvas, 'worldBox' | 'view' | 'go' | 'zoom' | 'onZoom'>;
  /** Your own name, on the guest's page: there a click selects. */
  you: string | undefined;
  say(message: Move): void;
}): OnCanvas {
  const { main, lead, list, canvas, you, say } = io;
  const pick = you !== undefined;
  const abort = new AbortController();
  const { signal } = abort;
  let ended = false;
  let queued = false;
  let own: ElementRef | null = null;
  let touched = false;
  /** What each frame was told last, so it hears only of a list that changed. */
  const sent = new Map<Frame, string>();
  const nodes = new Map<number, { sign: string; node: HTMLElement }>();

  const people = createPeople({ you, after: swapPorts.after, changed: schedule });
  const pointers = createPointers(
    (at, tap) => say({ type: 'pointer', at, ...(tap ? { tap: true } : {}) }),
    swapPorts.after,
  );
  const where = createShowWhere({ of: people.of, lead, list, canvas });

  const layer = document.createElement('div');
  layer.className = 'share-pointers';
  layer.setAttribute('aria-hidden', 'true');
  const sizer = main.querySelector<HTMLElement>('[data-canvas="sizer"]');
  sizer?.append(layer);

  const spotOf = (frame: Frame): Spot => {
    const name = list.thing(frame);
    return name === null ? { on: 'card', width: list.widthOf(frame) } : { on: 'thing', name };
  };

  function tell(frame: Frame): void {
    const widths = frame === lead ? widthCards(list).map((card) => list.widthOf(card)) : undefined;
    const drawn = people.frame(spotOf(frame), widths);
    const sign = JSON.stringify(drawn);
    if (sent.get(frame) === sign) return;
    sent.set(frame, sign);
    sendPeople(frame, { type: 'people', people: drawn });
  }

  /** A frame that loaded knows nothing. */
  function greet(frame: Frame): void {
    sendPeople(frame, { type: 'watch', pointer: true, pick });
    sent.delete(frame);
    where.forget(frame);
    tell(frame);
  }

  /** The pointers over the empty board: from the lead frame's corner, at the canvas's zoom. */
  function paint(): void {
    const shown = people.board();
    const tones = new Set(shown.map((one) => one.tone));
    for (const [tone, { node }] of nodes) {
      if (tones.has(tone)) continue;
      node.remove();
      nodes.delete(tone);
    }
    if (shown.length === 0) return;
    const zoom = canvas.zoom();
    const corner = contentCorner(lead, zoom);
    const origin = layer.getBoundingClientRect();
    for (const one of shown) {
      const sign = JSON.stringify([one.name, one.tap]);
      let drawn = nodes.get(one.tone);
      const fresh = drawn?.sign !== sign;
      if (!drawn || fresh) {
        drawn?.node.remove();
        drawn = { sign, node: pointerNode(one) };
        nodes.set(one.tone, drawn);
      }
      const x = corner.left - origin.left + one.at.x * zoom;
      const y = corner.top - origin.top + one.at.y * zoom;
      drawn.node.style.setProperty('translate', `${x}px ${y}px`);
      // Appended once it has its place, so it does not glide in from the corner.
      if (fresh) layer.append(drawn.node);
    }
  }

  function schedule(): void {
    if (queued || ended) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (ended) return;
      for (const frame of list.frames()) if (frame.ready) tell(frame);
      paint();
    });
  }

  function select(element: ElementRef | null): void {
    if (JSON.stringify(element) === JSON.stringify(own)) return;
    own = element;
    people.select(element);
    say({ type: 'select', element });
  }

  function onMessage(event: MessageEvent): void {
    const spoken = frameMessage(list.frames(), event);
    if (spoken) {
      const { frame, message } = spoken;
      // `elements` of a frame not yet ready: it loaded before this page's script ran.
      if (message.type === 'ready' || (message.type === 'elements' && !frame.ready)) greet(frame);
      return;
    }
    const heard = peopleMessage(list.frames(), event);
    if (!heard) return;
    const { frame, message } = heard;
    if (message.type === 'taken') select(message.element);
    else if (message.type === 'revealed') where.revealed(frame, message.box);
    // A right click selects where a click does; the numbers' own messages are not for this file.
    else if (message.type === 'asked') {
      if (pick) select(message.element);
    } else if (message.type !== 'point') return;
    else if (message.at === null) pointers.move(null, frame.channel);
    else {
      const spot = spotOf(frame);
      const at: Place =
        spot.on === 'card'
          ? { ...spot, ...message.at, ...(message.over ? { over: message.over } : {}) }
          : { ...spot, ...message.at };
      if (message.tap) pointers.tap(at, frame.channel);
      else pointers.move(at, frame.channel);
    }
  }

  function boardAt(event: MouseEvent): Place {
    const zoom = canvas.zoom();
    const pointer = { x: event.clientX, y: event.clientY };
    return { on: 'board', ...worldPoint(pointer, contentCorner(lead, zoom), zoom) };
  }

  window.addEventListener('message', onMessage, { signal });
  const region = main.querySelector<HTMLElement>('[data-shell="canvas"]');
  region?.addEventListener(
    'pointerdown',
    (event) => {
      touched = event.pointerType === 'touch';
    },
    { capture: true, signal },
  );
  // A finger's move is a scroll and says nothing.
  region?.addEventListener(
    'pointermove',
    (event) => {
      if (event.pointerType !== 'touch') pointers.move(boardAt(event));
    },
    { signal },
  );
  region?.addEventListener(
    'pointerleave',
    (event) => {
      if (event.pointerType !== 'touch') pointers.move(null);
    },
    { signal },
  );
  // The click a pan ends with never comes here (`canvas/pan.ts` keeps it).
  region?.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element;
      // The empty board alone: neither a card or thing, nor a bar over the canvas.
      if (!target.closest('[data-canvas="scroll"]') || target.closest('figure')) return;
      if (touched) pointers.tap(boardAt(event));
      if (pick) select(null);
    },
    { signal },
  );

  const resized = new ResizeObserver(paint);
  if (sizer) resized.observe(sizer);
  const stops = [canvas.onZoom(paint), list.onChange(schedule)];
  for (const frame of list.frames()) if (frame.ready) greet(frame);

  return {
    hear: people.hear,
    health(state) {
      if (state === 'lost') people.lost();
      else if (own !== null) {
        people.select(own);
        say({ type: 'select', element: own });
      }
    },
    select,
    show: where.show,
    go(element) {
      select(element);
      void where.reveal(element);
    },
    end() {
      ended = true;
      abort.abort();
      resized.disconnect();
      for (const stop of stops) stop();
      for (const frame of list.frames()) {
        sendPeople(frame, { type: 'watch', pointer: false, pick: false });
        sendPeople(frame, { type: 'people', people: [] });
      }
      layer.remove();
    },
  };
}
