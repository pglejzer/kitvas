// Width cards that scroll together (plan 31, goal 10), in Edit and in Preview. With two or more
// width cards, a card whose page scrolls tells the section at the top of its view (`anchor` of
// `scrolled`), and every other card is sent there (`scroll-to` with that anchor): each puts its own
// copy of the section at the same place, or goes by the share of its page where that section is
// hidden at its width (`scrollTopFor` of the frame's `page/canvas.ts`). A frame is quiet for a
// moment after a `scroll-to` (`FOLLOW_QUIET_MS`), so a card that follows never sends its scroll
// back. The "Cards scroll together" button in the width pill's More turns it off and on, shown with
// two or more cards; the browser keeps the choice (`kitvas.cards.together`, `off` while off).
// Compare keeps its own sync (`canvas.ts`), and a thing of the board scrolls on its own.

import type { SectionAnchor } from '../../channel/canvas-protocol.ts';
import { text } from '../edit/texts.ts';
import type { Frame } from '../frames.ts';
import type { CardSource } from './card-list.ts';
import { sendScrollTo } from './frame-link.ts';
import { browserStorage } from './views.ts';

const KEY = 'kitvas.cards.together';

/** Whether the cards scroll together: on, unless the browser kept `off`. */
export function togetherOn(storage: Pick<Storage, 'getItem'>): boolean {
  try {
    return storage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

/** The width cards, the edit card first; a thing of the board is in the card list, but no card. */
export const widthCards = (cards: CardSource): Frame[] =>
  cards.frames().filter((frame) => frame.element.dataset.frame !== 'thing');

/** "Top of the page": the page in each frame goes to its start, the canvas to `top` (the cards). */
export function toTop(
  frames: readonly Frame[],
  scroll: Pick<HTMLElement, 'scrollTop'>,
  top: number,
): void {
  for (const frame of frames) sendScrollTo(frame, 0);
  scroll.scrollTop = top;
}

export type Together = {
  /** A frame's page scrolled: while on, the other width cards follow it. */
  scrolled(frame: Frame, scroll: { ratio: number; anchor?: SectionAnchor }): void;
};

export function mountTogether(main: HTMLElement, cards: CardSource | undefined): Together {
  const button = main.querySelector<HTMLButtonElement>('button[data-dock-together]');
  let on = togetherOn(browserStorage);

  function render(): void {
    if (!button) return;
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? text('canvas.together.on') : text('canvas.together.off');
    button.hidden = !cards || widthCards(cards).length < 2;
  }

  button?.addEventListener('click', () => {
    on = !on;
    try {
      browserStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
      // Storage is off: the choice lasts for this visit.
    }
    render();
  });
  cards?.onChange(render);
  render();

  return {
    scrolled(frame, scroll) {
      if (!on || !cards) return;
      const all = widthCards(cards);
      if (!all.includes(frame)) return;
      for (const other of all) {
        if (other !== frame) sendScrollTo(other, scroll.ratio, scroll.anchor);
      }
    },
  };
}
