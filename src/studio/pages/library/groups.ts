// The groups of cards of a library page. A long group shows its first cards and folds the rest into
// a `details`, so it opens without a script and the pictures in it are not loaded before.

import type { Translate } from '../../../shared/index.ts';
import { type Html, html } from '../html.ts';

export type CardGroup = { id: string; title: string; cards: readonly Html[] };

/** Cards of a group shown before "Show N more"; it fills whole rows of 1, 2, 3 and 4 columns. */
export const GROUP_CARDS = 12;

function group(t: Translate, { id, title, cards }: CardGroup): Html {
  const rest = cards.slice(GROUP_CARDS);
  const more =
    rest.length === 0
      ? ''
      : html`<details class="lib-more" id="more-${id}"><summary class="k-btn">${t('studio.library.more', { count: rest.length })}</summary><ul class="lib-grid" role="list">${rest}</ul></details>`;
  return html`<section class="lib-group" aria-labelledby="group-${id}"><h2 id="group-${id}">${title}<span class="k-count">${cards.length}</span></h2><ul class="lib-grid" role="list">${cards.slice(0, GROUP_CARDS)}</ul>${more}</section>`;
}

/** The groups in the order given; a group with no card is left out. */
export function cardGroups(t: Translate, groups: readonly CardGroup[]): Html {
  return html`${groups.filter((item) => item.cards.length > 0).map((item) => group(t, item))}`;
}
