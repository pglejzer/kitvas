// A flow's card on the start page (the Flows view), in the drafts' card style: the start screen's
// picture, the name as the link that covers the card, "Play", its screens and a tag that counts the
// broken links.

import type { Translate } from '../../../shared/index.ts';
import { type Html, html } from '../html.ts';
import { type Card, thumbBox } from './card.ts';

export type FlowCard = {
  name: string;
  /** Where Play goes: the start screen of the flow in the player. */
  href: string;
  /** The card of the draft the flow starts in; `undefined` when there is no such draft. */
  start: Card | undefined;
  screens: number;
  broken: number;
};

export function flowCard(t: Translate, flow: FlowCard): Html {
  const broken = flow.broken === 0 ? '' : t('studio.flows.broken', { count: flow.broken });
  return html`<li class="gallery-card" data-search="${flow.name}">${thumbBox(t, flow.start, broken)}<h3 title="${flow.name}"><a class="gallery-name" href="${flow.href}">${flow.name}</a></h3><p class="gallery-meta k-meta"><span>${t('studio.flows.play')}</span><span>${t('studio.flows.screens', { count: flow.screens })}</span></p></li>`;
}
