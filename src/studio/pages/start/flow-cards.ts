// The start page's flows (flows design, "The start page"): when the project has flows, a section
// under the drafts with one card for each, in the drafts' card style (the start screen's picture,
// the name as the link that covers the card, "Play", its screens and a count of broken links). A
// card is not searched or folded: the search and the fold are the drafts'.

import type { Translate } from '../../../shared/index.ts';
import { type Html, html } from '../html.ts';

export type FlowCard = {
  name: string;
  /** Where Play goes: the start screen of the flow in the player. */
  href: string;
  /** The start screen's picture box, as a draft's card has it. */
  thumb: Html;
  screens: number;
  broken: number;
};

function card(t: Translate, flow: FlowCard): Html {
  const broken =
    flow.broken === 0
      ? ''
      : html`<span class="gallery-status"><span class="k-dot" data-state="fix"></span><span class="k-fix">${t('studio.flows.broken', { count: flow.broken })}</span></span>`;
  return html`<li class="gallery-card">${flow.thumb}<h3><a class="gallery-name" href="${flow.href}">${flow.name}</a></h3><p class="gallery-meta k-meta"><span>${t('studio.flows.play')}</span><span>${t('studio.flows.screens', { count: flow.screens })}</span></p>${broken}</li>`;
}

export function flowCards(t: Translate, flows: readonly FlowCard[]): Html {
  if (flows.length === 0) return html``;
  return html`<section class="flow-list"><header class="gallery-head"><h2>${t('studio.flows.title')}</h2></header><ul class="gallery-grid" role="list">${flows.map((flow) => card(t, flow))}</ul></section>`;
}
