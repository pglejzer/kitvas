// The live loop over a fake frame, bridge, page and clock: what `live-frame.test.ts` and
// `leave.test.ts` share.

import type { EditStudioBody } from '../../../../../client/channel/edit-protocol.ts';
import type { Bridge } from '../../../../../client/studio/edit/bridge.ts';
import { createStore } from '../../../../../client/studio/edit/store.ts';
import {
  createLiveFrame,
  type LiveFrameIo,
} from '../../../../../client/studio/edit/sync/live-frame.ts';
import type { Frame } from '../../../../../client/studio/frames.ts';
import { frameAddress } from '../../../../../client/studio/live/swap/frame-address.ts';
import type { EditState } from '../../../../../src/studio/api/edit/edit-schemas.ts';
import { fakeClock } from '../../../../helpers/studio/fake-clock.ts';

export const HERO = 'src/tsx/sections/Hero.tsx';
export const BOARD = 'board/things.json';
const CHANNEL = 'c'.repeat(20);
export const HASH = `#kitvas=${CHANNEL}&studio=5173`;
export const DRAFT = 'http://kitvas.localhost:5174/f/key123/shop';
export const FRAME = `${DRAFT}/v2/html/index.html?state=default${HASH}`;
/** The same draft after the studio started again: another port, key and channel. */
export const SERVED = 'http://kitvas.localhost:5180/f/newkey/shop/v2/html/index.html';
export const OTHER_HASH = `#kitvas=${'d'.repeat(20)}&studio=5173`;
export const PAGE = 'http://kitvas.localhost:5173/drafts/shop?version=2&state=default&width=1280';

/** Lets every promise that can settle now settle. */
export const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

export const editState = (version: number, etags: Record<string, string> = {}): EditState => ({
  slug: 'shop',
  version,
  session: null,
  format: 'scss',
  etags,
  tokens: [],
  things: [],
});

export const source = (fields: Record<string, unknown>) => ({
  event: 'source',
  data: JSON.stringify({ slug: 'shop', version: 2, files: {}, by: 'other', ...fields }),
});
export const build = (version: number, state = 'succeeded', script?: string) => ({
  event: 'build',
  data: JSON.stringify({ slug: 'shop', version, state, ms: 300, script }),
});

/** Where a card's frame goes when it loads build `live` of `version`. */
export const loaded = (from: string, live: number, version = 2): string | undefined =>
  frameAddress(from, { version, state: 'default', live });

/** An editor in edit mode on version 2, with a fake frame, bridge, page and clock. */
export function setup() {
  const clock = fakeClock(1_000);
  const store = createStore('shop');
  store.set({ on: true, edit: editState(2, { [HERO]: '"old"' }), etags: { [HERO]: '"old"' } });
  const element = { src: FRAME };
  const frame: Frame = {
    role: 'current',
    channel: CHANNEL,
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  const sent: EditStudioBody[] = [];
  let requests = 0;
  /** The width cards, the edit card first; a test adds more. */
  const cards: Frame[] = [frame];
  const bridge: Bridge = {
    frame,
    send: (body) => {
      sent.push(body);
    },
    on: () => () => undefined,
    receive: () => undefined,
    nextRequest: () => {
      requests += 1;
      return requests;
    },
    frames: () => cards,
    sendLive: () => undefined,
    onLive: () => () => undefined,
    receiveLive: () => undefined,
  };
  const main: { dataset: DOMStringMap } = { dataset: { state: 'default', version: '2' } };
  const pages: string[] = [];
  const reads: string[] = [];
  /** The cards asked to take a build in place, each with the build's number. */
  const swaps: [Frame, number][] = [];
  /** The draft script each of those swaps named. */
  const named: (string | undefined)[] = [];
  /** The cards asked for their scroll before a load, each with the build's number. */
  const leaves: [Frame, number][] = [];
  const answers = { state: editState(2), served: undefined as string | undefined };
  /** The visible area of a card; a card not named here is wholly on screen. */
  const areas = new Map<Frame, number>();
  const io: LiveFrameIo = {
    visible: (card) => areas.get(card) ?? 1,
    getEditState: async (slug) => {
      reads.push(slug);
      return { ok: true, status: 200, body: answers.state };
    },
    after: (ms, fn) => clock.after(ms, fn),
    now: () => clock.now(),
    page: () => pages.at(-1) ?? PAGE,
    replacePage: (href) => {
      pages.push(href);
    },
    servedFrame: async () => answers.served,
    claudeLabel: () => 'Edited the code',
    swap: (card, live, script) => {
      swaps.push([card, live]);
      named.push(script);
    },
    leave: (card, live) => {
      leaves.push([card, live]);
    },
  };
  const live = createLiveFrame({ slug: 'shop', store, bridge, main }, io);
  return {
    clock,
    store,
    element,
    frame,
    cards,
    sent,
    main,
    pages,
    reads,
    swaps,
    named,
    leaves,
    answers,
    areas,
    io,
    live,
  };
}

export const WIDE_HASH = `#kitvas=${'w'.repeat(20)}&studio=5173`;
export const WIDE = `${DRAFT}/v2/html/index.html?state=default${WIDE_HASH}`;

/** A second width card on its own channel. */
export function wideCard(): { card: Frame; element: { src: string } } {
  const element = { src: WIDE };
  const card: Frame = {
    role: 'current',
    channel: 'w'.repeat(20),
    element: element as unknown as HTMLIFrameElement,
    ready: true,
  };
  return { card, element };
}

/** Adds `count` width cards to the editor, each with the visible area given. */
export function addCards(env: ReturnType<typeof setup>, ...areas: number[]): Frame[] {
  return areas.map((area) => {
    const { card } = wideCard();
    env.cards.push(card);
    env.areas.set(card, area);
    return card;
  });
}
