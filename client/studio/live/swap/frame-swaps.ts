// A finished build shown in every card of a page (ADR 0058), on the draft page (`edit/sync/`) and on
// a guest's (`guest/`). A card whose frame already shows that version takes the build in place
// (`swap`): its document, scroll and overlays stay. Any other card, and one that cannot take it,
// loads its frame again at that version; a frame that shows another page is first asked where it is
// scrolled (`leave`), so the new page opens there. One build at a time goes into a card, and the
// newest is the one that shows. Everything of the page is an injected port, so the steps are tested
// without a browser; what decides that a build is wanted belongs to the page.

import type { Scroll, SwapStep } from '../../../channel/protocol.ts';
import type { Frame } from '../../frames.ts';
import { samePage, withScrollAt } from './frame-address.ts';
import { frameOrder, takesNow } from './frame-order.ts';

/**
 * A card asked to take a build in place has this long to answer. After it the frame is loaded
 * again, which is slower than any swap and loses the scroll: the limit is only for a frame that
 * will never answer, like one whose runtime is older than the swap.
 */
export const SWAP_ANSWER_MS = 30_000;

/**
 * A card asked to `leave` has this long to say where it is scrolled. A runtime older than the
 * message never answers, and its load must not wait long: the page then opens at its top.
 */
export const LEAVE_ANSWER_MS = 500;

/** What the swap needs of its page. */
export type SwapIo = {
  /** Calls `fn` once after `ms`; the function it returns cancels that call. */
  after(ms: number, fn: () => void): () => void;
  /**
   * Asks a card's frame to take build `live` into the page it shows (`sendSwap`). `script` names
   * the build's draft script (ADR 0102); none when the files on disk hold one no event named.
   */
  swap(frame: Frame, live: number, script: string | undefined): void;
  /** Asks a card's frame for its scroll before it is loaded for build `live` (`sendLeave`). */
  leave(frame: Frame, live: number): void;
  /** The part of a card's frame showing on the canvas, in pixels squared; none: all on screen. */
  visible?(frame: Frame): number;
  /** Every card's frame, the one worked in first. */
  frames(): readonly Frame[];
  /** Where a card's frame goes to load the build; `undefined` leaves the card as it is. */
  address(frame: Frame, build: { version: number; live: number }): string | undefined;
  /** Whether a card that shows the build's version takes it; without it every card does. */
  takes?(frame: Frame): boolean;
  /** Every card shows the build. */
  shown?(): void;
  /** Whether the build of a change the gesture that just ended made comes in this one's place. */
  replaced?(version: number): boolean;
};

export type FrameSwaps = {
  /** Every card takes build `script` of `version`: in place when it shows that version, else loaded. */
  take(build: { version: number; script: string | undefined }): void;
  /** A card's frame said `ready`: `live` is the build a swap put into its page, absent after a load. */
  ready(frame: Frame, live?: number): void;
  /**
   * A card's frame answered a `leave`, or a swap whose build is not in its page. `scroll` is where
   * it was scrolled, sent with `failed`: the page loaded again opens there.
   */
  swapped(frame: Frame, live: number, step: SwapStep, scroll?: Scroll): void;
};

/** A build a card is to show: the build, and where its frame goes when it loads it. */
type Asked = { live: number; version: number; address: string; script: string | undefined };

/** An answer a card was asked for. `from`: its frame's address then. `leaves`: another page's. */
type Waited = Asked & { from: string; leaves: boolean };

export function createFrameSwaps(io: SwapIo): FrameSwaps {
  let loads = 0;
  /** The cards that do not show the build yet: sent to a new address, or asked to take it. */
  let loading = new Set<Frame>();
  /** The cards asked to swap or to leave, each with the way to stop waiting for it. */
  const swapping = new Map<Frame, Waited & { cancel: () => void }>();
  /** The cards off screen that wait for their turn, and the cards asked that have not answered. */
  let queue: (Asked & { frame: Frame })[] = [];
  const active = new Set<Frame>();

  /** Loads a card's frame at `address`: a new document, which says `ready` when it is there. */
  function navigate(frame: Frame, address: string): void {
    frame.ready = false;
    frame.element.src = address;
  }

  /** No answer is waited for from this card any more. */
  function forget(frame: Frame): void {
    swapping.get(frame)?.cancel();
    swapping.delete(frame);
  }

  /** Loads a card's build as a new document, waited for until it says `ready`. */
  function visit(frame: Frame, live: number, address: string): void {
    navigate(frame, address);
    // A page that never says `ready` holds the cards off screen no longer than a swap would.
    io.after(SWAP_ANSWER_MS, () => {
      if (live === loads) release(frame);
    });
  }

  /**
   * A card that was asked loads its build: it left, or it cannot take the build in place. Not when
   * its frame was sent to another page meanwhile (an older version in the timeline): that page says
   * `ready` on its own. A card that left is still waited for, one whose swap failed is not.
   */
  function plainly(frame: Frame, asked: Waited, scroll?: Scroll): void {
    if (samePage(frame.element.src, asked.from)) {
      const address = scroll ? withScrollAt(asked.address, scroll) : asked.address;
      if (asked.leaves) {
        visit(frame, asked.live, address);
        return;
      }
      navigate(frame, address);
    }
    release(frame);
  }

  /** Asks a card to take its build in place, or, from another page, for its scroll. */
  function ask(frame: Frame, asked: Asked): void {
    forget(frame);
    const from = frame.element.src;
    const waited = { ...asked, from, leaves: !samePage(from, asked.address) };
    const cancel = io.after(waited.leaves ? LEAVE_ANSWER_MS : SWAP_ANSWER_MS, () => {
      swapping.delete(frame);
      plainly(frame, waited);
    });
    swapping.set(frame, { ...waited, cancel });
    if (waited.leaves) io.leave(frame, asked.live);
    else io.swap(frame, asked.live, asked.script);
  }

  /** A card takes its build: one that can answer is asked, else it loads the address. */
  function launch(item: Asked & { frame: Frame }): void {
    const { frame, ...asked } = item;
    active.add(frame);
    if (frame.ready) ask(frame, asked);
    else visit(frame, asked.live, asked.address);
  }

  /** A card answered (or failed to): when no asked card is left, the next one off screen goes. */
  function release(frame: Frame): void {
    if (!active.delete(frame) || active.size > 0) return;
    const next = queue.shift();
    if (next) launch(next);
  }

  return {
    take({ version, script }) {
      loads += 1;
      const live = loads;
      const cards = io.frames();
      const moves: [Frame, string][] = [];
      for (const frame of cards) {
        // A card asked to leave still shows the older page: it takes every build.
        const stays = !swapping.get(frame)?.leaves;
        if (stays && io.takes?.(frame) === false) continue;
        const address = io.address(frame, { version, live });
        if (address !== undefined) moves.push([frame, address]);
      }
      if (moves.length === 0) return;
      // An answer to an older build is no longer waited for.
      for (const frame of [...swapping.keys()]) forget(frame);
      loading = new Set(moves.map(([frame]) => frame));
      // The card looked at and the visible ones take the build now; the others one after another,
      // so their work never runs while those take theirs. A newer build drops the queue.
      active.clear();
      const items = moves.map(([frame, address]) => ({
        frame,
        address,
        live,
        version,
        script,
        selected: frame === cards[0],
        area: io.visible?.(frame) ?? 1,
      }));
      const ordered = frameOrder(items);
      queue = ordered.filter((item) => !takesNow(item));
      for (const item of ordered.filter(takesNow)) launch(item);
      // Every card off screen and none the selection's: the first of them goes at once.
      const first = active.size === 0 ? queue.shift() : undefined;
      if (first) launch(first);
    },
    ready(frame, live) {
      const asked = swapping.get(frame);
      // The answer to an older swap, or to one no longer waited for: not the build asked for.
      if (live !== undefined && live !== asked?.live) return;
      // Without a build number the frame loaded: it shows the build on disk, however it came.
      forget(frame);
      if (!loading.delete(frame)) return;
      // A card removed meanwhile never says `ready`; the others need not wait for it.
      const cards = io.frames();
      for (const one of [...loading]) {
        if (cards.includes(one)) continue;
        loading.delete(one);
        active.delete(one);
        forget(one);
      }
      queue = queue.filter((item) => cards.includes(item.frame));
      release(frame);
      if (loading.size === 0) io.shown?.();
    },
    swapped(frame, live, step, scroll) {
      const asked = swapping.get(frame);
      // The answer to an older swap, or to one no longer waited for.
      if (!asked || asked.live !== live) return;
      if (step === 'held') {
        // A gesture runs in the card. It says `free` when that ends, however long it takes.
        asked.cancel();
        release(frame);
        return;
      }
      forget(frame);
      if (step === 'failed') {
        plainly(frame, asked, scroll);
        return;
      }
      release(frame);
      // `free`: the gesture ended. A change it made is on its way, and that build is the one to
      // show; without one this build is asked for again.
      if (!io.replaced?.(asked.version)) ask(frame, asked);
    },
  };
}
