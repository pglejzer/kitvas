// The draft page's part in a sharing: the bar's Share button, and, while this draft is shared, the
// host's place in the room, where it says what is on screen at once and at each change, where its
// page is scrolled, and sees where the guests are.

import type { ElementRef, HostMessage } from '../../../src/shared/values/share.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import type { EditorState, Store } from '../edit/store.ts';
import { type Frame, frameMessage } from '../frames.ts';
import { swapPorts } from '../live/swap/page-ports.ts';
import { connectRoom } from '../room/connection.ts';
import { mountOnCanvas, type OnCanvas } from '../room/on-canvas.ts';
import { mountShareButton } from '../share/button.ts';
import { createScrollSayer } from '../share/scroll.ts';
import { createSayer, readScreen, showOf } from '../share/show.ts';
import { onSharing, setPeople } from '../share/state.ts';
import type { Opening } from './opening.ts';

/** What on `main` a change of the screen shows on: the view's data and the menus' current item. */
const WATCHED = [
  'data-version',
  'data-state',
  'data-width',
  'data-view',
  'data-compare',
  'aria-current',
];

/** What of the draft page the people are shown on; a page that compares has none. */
export type DraftPeople = {
  lead: Frame;
  list: CardList;
  canvas: Canvas;
  store: Store | undefined;
};

/** The first selected element, in its chosen copy, while the editor is on. */
export function selectionOf({ on, selection, copies }: EditorState): ElementRef | null {
  const id = on ? selection[0] : undefined;
  if (id === undefined) return null;
  const item = copies.find((copy) => copy.id === id)?.item;
  return item === undefined ? { id } : { id, item };
}

export function mountDraftShare(
  main: HTMLElement,
  opening: Opening,
  people: DraftPeople | undefined,
): void {
  const now = () => showOf(readScreen(main));
  const slug = main.dataset.draft;
  let room: { say(message: HostMessage): void; close(): void } | undefined;
  let here: OnCanvas | undefined;
  let unhear: (() => void) | undefined;
  const sayer = createSayer((show) => room?.say({ type: 'show', show }));
  const watch = new MutationObserver(() => sayer.say(now()));
  // Heard from the start: a host who scrolls first and shares then has a place already.
  // A page that compares says no place: guests keep what was shown last.
  const scrolls =
    people && createScrollSayer((at) => room?.say({ type: 'scroll', at }), swapPorts.after);
  if (people) {
    window.addEventListener('message', (event) => {
      const heard = frameMessage(people.list.frames(), event);
      // A thing of the board scrolls on its own.
      if (heard?.message.type === 'scrolled' && people.list.thing(heard.frame) === null) {
        scrolls?.scrolled(heard.message);
      }
    });
  }

  // A button that is not there waits for nothing.
  mountShareButton(
    main,
    now,
    opening.hold(),
    people && ((who) => here?.show(who) ?? Promise.resolve(false)),
  );
  onSharing((view) => {
    const mine = view.on && view.slug === slug;
    if (mine && !room) {
      if (people) {
        const { store, ...on } = people;
        const mounted = mountOnCanvas({
          main,
          ...on,
          you: undefined,
          say: (message) => room?.say(message),
        });
        here = mounted;
        if (store) {
          mounted.select(selectionOf(store.get()));
          unhear = store.subscribe((state) => mounted.select(selectionOf(state)));
        }
      }
      room = connectRoom<HostMessage>(
        `ws://${location.host}/api/v1/share/live`,
        (message) => {
          if (message.type === 'people') setPeople(message.people);
          here?.hear(message);
        },
        (health) => {
          here?.health(health);
          if (health !== 'open') return;
          sayer.again(now());
          scrolls?.again();
        },
      );
      watch.observe(main, { subtree: true, attributes: true, attributeFilter: WATCHED });
    } else if (!mine && room) {
      watch.disconnect();
      unhear?.();
      here?.end();
      here = undefined;
      room.close();
      room = undefined;
    }
  });
}
