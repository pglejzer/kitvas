// A guest's page follows what the host has on screen. Each `shown` is held against what the page
// has: another version or a newer build goes into the frames, a state and options are sent to them,
// and only then the cards and the things follow. The first card loads alone: each sandboxed frame
// loads its own copy of the scripts, so the others wait until it shows. Everything of the page is
// an injected port, so the steps are tested without a browser.

import type { OptionChoice } from '../../../src/shared/values/options.ts';
import type { RoomMessage, SharedThing, Shown } from '../../../src/shared/values/share.ts';
import { MAX_LINKS } from '../../channel/protocol.ts';
import type { Frame } from '../frames.ts';

export type ShownMessage = Extract<RoomMessage, { type: 'shown' }>;

export type FollowIo = {
  /** The card the server drew: it loads before the rest gets an address. */
  lead: Frame;
  /** Every frame on the canvas, and of them the cards of the page: a thing has no state. */
  frames(): readonly Frame[];
  cards(): readonly Frame[];
  take(build: { version: number; script: string | undefined }): void;
  state(frame: Frame, state: string): void;
  options(frame: Frame, choice: OptionChoice): void;
  links(frame: Frame, ids: readonly string[]): void;
  /** The page's own words and widths, before any frame hears of it. */
  paint(shown: Shown): void;
  /** The cards beside the first one, and the board's things. */
  beside(shown: Shown, things: readonly SharedThing[]): void;
};

/** Whether a page that shows `has` misses a value of `wanted`. */
const misses = (has: OptionChoice, wanted: OptionChoice): boolean =>
  Object.entries(wanted).some(([id, value]) => has[id] !== value);

/** `first` is what the server drew into the page. */
export function createFollow(io: FollowIo, first: Shown) {
  let now = first;
  let things: readonly SharedThing[] = [];
  let links: readonly string[] = [];
  /** The first card is there: the rest may load. */
  let begun = false;

  return {
    hear(message: ShownMessage): void {
      const before = now;
      now = message.shown;
      things = message.things;
      const asked = message.links.slice(0, MAX_LINKS);
      const relinked = asked.join('\n') !== links.join('\n');
      links = asked;
      io.paint(now);
      const moved = now.version !== before.version;
      if (moved || now.build > before.build) {
        io.take({ version: now.version, script: now.script });
      }
      // A frame that is still to load, or loads another version, opens with these in its address.
      if (!moved) {
        if (now.state !== before.state) {
          for (const frame of io.cards()) if (frame.ready) io.state(frame, now.state);
        }
        if (misses(before.choice, now.choice) || misses(now.choice, before.choice)) {
          for (const frame of io.frames()) if (frame.ready) io.options(frame, now.choice);
        }
      }
      if (relinked) for (const frame of io.frames()) if (frame.ready) io.links(frame, links);
      if (begun) io.beside(now, things);
    },
    /** This window shows the same thing another way: the page again, and no frame hears of it. */
    again(): void {
      io.paint(now);
      if (begun) io.beside(now, things);
    },
    /** A frame shows a new render, loaded or taken in place, with this state and these options. */
    ready(frame: Frame, has: { state: string; choice: OptionChoice }): void {
      if (io.cards().includes(frame) && has.state !== now.state) io.state(frame, now.state);
      if (misses(has.choice, now.choice)) io.options(frame, now.choice);
      // Also when empty: from then on the frame hands over a press on a link and never leaves.
      io.links(frame, links);
      if (frame !== io.lead || begun) return;
      begun = true;
      io.beside(now, things);
    },
  };
}
