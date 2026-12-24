// A guest's page of a shared draft: the draft page's canvas without the editor, led by what the host
// shows (`follow.ts`). The zoom, the pan and the scroll are the guest's own, and nothing here writes
// a draft. What people wrote reaches the page as text alone. The page markup
// (`src/studio/share/pages/guest-page.ts`) is the contract: change both together.

import { OPTION_PARAM } from '../../../src/shared/values/options.ts';
import type { GuestMessage, Shown } from '../../../src/shared/values/share.ts';
import { isCanvasFrame } from '../../channel/canvas-protocol.ts';
import { mountCanvas } from '../canvas/canvas.ts';
import { cardSize } from '../canvas/caption.ts';
import { createCardList } from '../canvas/card-list.ts';
import { extraWidths } from '../canvas/card-rules.ts';
import { createWidthCard, sizeFrame, type WidthCard } from '../canvas/cards/width-card.ts';
import { sendScrollTo } from '../canvas/frame-link.ts';
import { widthCards } from '../canvas/together.ts';
import { chooseWidth, readShown, shownWidth } from '../canvas/width.ts';
import { mountComments } from '../comments/comments.ts';
import { mountCommentsOnPage } from '../comments/on-page.ts';
import {
  type Frame,
  findFrames,
  frameMessage,
  sendLinks,
  sendMeasure,
  sendOptions,
  sendState,
} from '../frames.ts';
import { frameAddress } from '../live/swap/frame-address.ts';
import { createFrameSwaps } from '../live/swap/frame-swaps.ts';
import { swapPorts } from '../live/swap/page-ports.ts';
import { connectRoom } from '../room/connection.ts';
import { mountOnCanvas } from '../room/on-canvas.ts';
import { mountGuestComments } from './comments.ts';
import { createFollow } from './follow.ts';
import { createHostScroll } from './host-scroll.ts';
import { createNote } from './note.ts';
import { mountGuestPeople } from './people.ts';
import { createPhoneView } from './phone.ts';
import { mountThings } from './things.ts';
import { words } from './words.ts';

/** The page's parts; `undefined` on a page without them. */
function partsOf(main: HTMLElement) {
  const slot = (name: string) => document.querySelector<HTMLElement>(`[data-guest="${name}"]`);
  const said = slot('said');
  const bar = slot('people');
  const count = slot('count');
  const list = slot('list');
  const rows = slot('rows');
  const nowhere = slot('nowhere');
  const note = slot('note');
  const comments = slot('comments');
  const open = document.querySelector<HTMLButtonElement>('button[data-guest="open-comments"]');
  const leave = document.querySelector<HTMLButtonElement>('button[data-guest="leave"]');
  const view = document.querySelector<HTMLButtonElement>('button[data-guest="view"]');
  const room = main.querySelector<HTMLElement>('[data-canvas="scroll"]');
  const world = main.querySelector<HTMLElement>('[data-canvas="world"]');
  const board = world?.querySelector<HTMLElement>('[data-board]');
  const lead = findFrames(main)[0];
  if (!said || !note || !leave || !world || !board || !lead) return undefined;
  if (!bar || !count || !list || !rows || !nowhere || !comments || !open) return undefined;
  if (!view || !room) return undefined;
  const people = { bar, count, list, rows, said: nowhere };
  return { said, people, note, leave, comments, open, view, room, world, board, lead };
}

/** What the server drew into the page. */
function drawn({ dataset }: HTMLElement): Shown {
  return {
    version: Number(dataset.version),
    build: Number(dataset.build),
    state: dataset.state ?? '',
    stateLabel: '',
    choice: {},
    width: shownWidth(readShown(dataset.width, dataset.view)),
    cards: 1,
    ...(dataset.script ? { script: dataset.script } : {}),
  };
}

export function startGuestPage(main: HTMLElement): void {
  const parts = partsOf(main);
  if (!parts) return;
  const { said, note: noteSlot, leave, world, board, lead } = parts;
  const list = createCardList(lead);
  const leadFigure = lead.element.closest('figure');
  const leadSize = leadFigure?.querySelector<HTMLElement>('[data-card-size]');
  const first = drawn(main);
  const phone = createPhoneView({
    main,
    room: parts.room,
    button: parts.view,
    changed(switched) {
      follow.again();
      if (switched) canvas?.fit();
    },
  });

  /** What this window shows: the host's, in the phone's own width while that holds. */
  function seen(shown: Shown): Shown {
    const own = phone.size();
    return own ? { ...shown, width: own.width, cards: 1 } : shown;
  }

  function sizeLead(shown: Shown): void {
    const { width } = seen(shown);
    const chosen = chooseWidth(readShown(main.dataset.width, null), width);
    main.dataset.width = String(chosen.width);
    if (chosen.view === null) delete main.dataset.view;
    else main.dataset.view = String(chosen.view);
    sizeFrame(lead.element, width, phone.size()?.height);
    if (leadSize) leadSize.textContent = cardSize(width, words);
  }

  // Before the canvas: its first fit is of the size this window shows.
  sizeLead(first);
  const canvas = mountCanvas(main, [lead], list);
  if (!canvas) return;
  const comments = mountGuestComments({
    slot: parts.comments,
    button: parts.open,
    wide: window.matchMedia('(min-width: 1024px)').matches,
    panel: (io) => mountComments(parts.comments, io),
    page: (io) => mountCommentsOnPage({ ...io, list, canvas }),
    say: (message) => room.say(message),
    go: (element) => here.go(element),
  });
  // Before the page's own listener: a frame that loaded already is not ready yet when it answers.
  const here = mountOnCanvas({
    main,
    lead,
    list,
    canvas,
    you: words('guest.you'),
    say(message) {
      if (message.type === 'select') comments.on(message.element);
      room.say(message);
    },
  });
  const people = mountGuestPeople({
    ...parts.people,
    show: here.show,
    rename: (name) => room.say({ type: 'name', name }),
  });
  let you: string | undefined;

  let now = first;
  /** The host's name, once the room told who is here. */
  let host: string | undefined;
  const extras = new Map<number, WidthCard>();
  const things = mountThings(board, lead, list, canvas);
  const hostScroll = createHostScroll({
    button: people.follow,
    cards: () => widthCards(list),
    send: sendScrollTo,
  });

  /** A frame's address for a build of what is shown, with the host's options in it. */
  function address(frame: Frame, live: number): string | undefined {
    const page = new URL('/', location.href);
    for (const [id, value] of Object.entries(now.choice)) {
      page.searchParams.set(`${OPTION_PARAM}${id}`, value);
    }
    const { version, state } = now;
    return frameAddress(frame.element.src, { version, state, live, page: page.href });
  }

  const swaps = createFrameSwaps({
    ...swapPorts,
    frames: list.frames,
    address: (frame, { live }) => address(frame, live),
  });

  const note = createNote({
    after: swapPorts.after,
    show(word) {
      const ended = word === 'over' || word === 'access' || word === 'left';
      // No draft on the screen: for good at the end, kept in place while it may come back.
      main.toggleAttribute('data-gone', ended || word === 'lost');
      // At the end nothing of the draft stays in the page, its frames neither.
      if (ended) main.replaceChildren(noteSlot);
      noteSlot.hidden = word === null;
      noteSlot.textContent = word === null ? '' : words(`guest.${word}`);
      if (word !== 'left') return;
      const back = document.createElement('a');
      back.className = 'k-btn k-btn-primary';
      back.href = '/';
      back.textContent = words('guest.back');
      noteSlot.append(back);
    },
  });

  function say(): void {
    // Until the room told both, what the server wrote stays.
    if (host === undefined || now === first) return;
    const { version, stateLabel: state, width } = now;
    said.textContent = words('guest.said', { host, version, state, width });
  }

  function paint(shown: Shown): void {
    now = shown;
    main.dataset.version = String(shown.version);
    main.dataset.state = shown.state;
    sizeLead(shown);
    say();
  }

  /** The cards beside the first one, narrow to wide by CSS `order`: none already there moves. */
  function showCards(shown: Shown, from: string): void {
    const wanted: readonly number[] = extraWidths(shown.cards, shown.width);
    for (const [width, card] of extras) {
      if (wanted.includes(width)) continue;
      extras.delete(width);
      card.figure.remove();
      list.remove(card.frame);
    }
    for (const width of wanted) {
      if (extras.has(width)) continue;
      const card = createWidthCard(lead, from, shown.state, width);
      if (!card) continue;
      card.figure.style.order = String(width);
      extras.set(width, card);
      world.append(card.figure);
      list.add(card.frame);
    }
    if (leadFigure) leadFigure.style.order = extras.size > 0 ? String(shown.width) : '';
  }

  const follow = createFollow(
    {
      lead,
      frames: list.frames,
      cards: () => widthCards(list),
      take: swaps.take,
      state: sendState,
      options: sendOptions,
      links: sendLinks,
      paint,
      beside(shown, sharedThings) {
        const from = address(lead, 0);
        if (from === undefined) return;
        showCards(seen(shown), from);
        // The board's things lie beside the host's widths: the phone's own has no place for them.
        things.show(phone.size() ? [] : sharedThings, from);
      },
    },
    first,
  );

  function ready(frame: Frame, has: Pick<Shown, 'state' | 'choice'>, live?: number): void {
    frame.ready = true;
    swaps.ready(frame, live);
    canvas?.frameReady(frame);
    things.ready(frame);
    follow.ready(frame, has);
    if (list.thing(frame) === null) hostScroll.ready(frame);
  }

  window.addEventListener('message', (event) => {
    const heard = frameMessage(list.frames(), event);
    if (!heard) return;
    const { frame, message } = heard;
    // The frame's backdrop is its page's ground, as on the draft page; a thing's comes in its box.
    if ((message.type === 'ready' || message.type === 'shown') && list.thing(frame) === null) {
      frame.element.style.backgroundColor = message.ground ?? '';
    }
    if (isCanvasFrame(message)) {
      canvas.hear(frame, message);
      if (message.type === 'scrolled' && message.hand && list.thing(frame) === null) {
        hostScroll.byHand();
      }
    } else if (message.type === 'ready') ready(frame, message, message.live);
    // The answer to the question below: the frame loaded before this script ran.
    else if (message.type === 'elements' && !frame.ready) ready(frame, first);
    else if (message.type === 'swap') {
      swaps.swapped(frame, message.live, message.step, message.scroll);
    } else if (message.type === 'box') things.box(frame, message);
    else if (message.type === 'press') note.pressed();
  });
  sendMeasure(lead, 1);

  const room = connectRoom<GuestMessage>(
    `wss://${location.host}/live`,
    (message) => {
      here.hear(message);
      comments.hear(message);
      if (message.type === 'hello') you = message.you;
      else if (message.type === 'shown') follow.hear(message);
      else if (message.type === 'scroll') hostScroll.hear(message.at);
      else if (message.type === 'people') {
        people.paint(message.people, you);
        host = message.people.find((person) => person.tone === 0)?.name;
        say();
      } else if (message.type === 'ended') {
        here.end();
        comments.end();
        note.end(message.why);
      }
    },
    (health) => {
      note.health(health);
      here.health(health);
    },
  );
  leave.addEventListener('click', () => {
    room.close();
    here.end();
    comments.end();
    note.end('left');
  });
}
