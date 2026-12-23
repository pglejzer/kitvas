// "Follow": a guest's page scrolls with the host's, at the guest's own width, until the guest
// scrolls by themselves.

import type { PageScroll } from '../../../src/shared/values/share.ts';
import type { sendScrollTo } from '../canvas/frame-link.ts';
import type { Frame } from '../frames.ts';

/** Keeps the host's place and sends it to the page's width cards while `button` is pressed. */
export function createHostScroll({
  button,
  cards,
  send,
}: {
  button: HTMLButtonElement;
  cards(): readonly Frame[];
  send: typeof sendScrollTo;
}) {
  let at: PageScroll = { ratio: 0 };
  let following = false;

  const sendTo = (frame: Frame): void => send(frame, at.ratio, at.anchor);
  const sendAll = (): void => {
    for (const frame of cards()) if (frame.ready) sendTo(frame);
  };
  function follow(on: boolean): void {
    following = on;
    button.setAttribute('aria-pressed', String(on));
  }
  button.addEventListener('click', () => {
    follow(!following);
    if (following) sendAll();
  });

  return {
    /** The host's page stands at `place`. */
    hear(place: PageScroll): void {
      at = place;
      if (following) sendAll();
    },
    /** A card shows a new render. */
    ready(frame: Frame): void {
      if (following) sendTo(frame);
    },
    /** The guest scrolled themselves. */
    byHand(): void {
      follow(false);
    },
    /** The sharing is over, or the guest left. */
    end(): void {
      follow(false);
      button.disabled = true;
    },
  };
}
