// What the host has on screen, as the guests are told it: read from the draft page, and said only
// when it changed. While the page compares versions it says nothing, so guests keep what was shown.

import type { OptionChoice } from '../../../src/shared/values/options.ts';
import type { Show } from '../../../src/shared/values/share.ts';
import { parseCards } from '../canvas/card-rules.ts';
import { choiceStoreOf } from '../options/choice.ts';

/** The page's own words of its screen. */
export type Screen = {
  compare: boolean;
  version: string | undefined;
  state: string | undefined;
  width: string | undefined;
  /** A width that is no preset. */
  view: string | undefined;
  choice: OptionChoice;
  cards: string | undefined;
};

export function showOf(screen: Screen): Show | null {
  if (screen.compare) return null;
  return {
    version: Number(screen.version),
    state: screen.state ?? '',
    choice: screen.choice,
    width: Number(screen.view ?? screen.width),
    cards: parseCards(screen.cards),
  };
}

export function readScreen(main: HTMLElement): Screen {
  const { version, state, width, view } = main.dataset;
  const cards = main.querySelector<HTMLElement>(
    '[data-dock="cards"] a[data-dock-cards][aria-current]',
  );
  return {
    compare: new URL(location.href).searchParams.has('compare'),
    version,
    state,
    width,
    view,
    choice: choiceStoreOf(main)?.get() ?? {},
    cards: cards?.dataset.dockCards,
  };
}

export type Sayer = {
  /** Says `show` when it differs from the last said; `null` (comparing) says nothing. */
  say(show: Show | null): void;
  /** A connection that opened has heard nothing: says it even if it was said before. */
  again(show: Show | null): void;
};

export function createSayer(send: (show: Show) => void): Sayer {
  let last: string | undefined;
  const say = (show: Show | null): void => {
    if (show === null) {
      last = undefined;
      return;
    }
    const written = JSON.stringify(show);
    if (written === last) return;
    last = written;
    send(show);
  };
  return {
    say,
    again(show) {
      last = undefined;
      say(show);
    },
  };
}
