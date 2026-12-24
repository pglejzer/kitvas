// What goes out of the host's page's scroll: at most one message in `POINTER_EVERY_MS`, the newest,
// and the last one always goes. No DOM.

import { type PageScroll, POINTER_EVERY_MS } from '../../../src/shared/values/share.ts';

/** `scrolled` hears each place; `again` says the last one to a connection that has heard nothing. */
export function createScrollSayer(
  say: (at: PageScroll) => void,
  after: (ms: number, run: () => void) => () => void,
) {
  // A page that just loaded stands at its top and tells no scroll.
  let last: PageScroll = { ratio: 0 };
  let waiting = false;

  function again(): void {
    say(last);
  }

  return {
    scrolled({ ratio, anchor }: PageScroll): void {
      // These two alone: the room refuses a message with anything else in it.
      last = anchor ? { ratio, anchor } : { ratio };
      if (waiting) return;
      waiting = true;
      after(POINTER_EVERY_MS, () => {
        waiting = false;
        again();
      });
    },
    again,
  };
}
