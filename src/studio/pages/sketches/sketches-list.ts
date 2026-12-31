// `/sketches`: the drafts that wait for a pick, one card each with its default sketch, newest
// change first. `client/studio/trash/` works Delete and swaps `data-library-body` after it.

import {
  type DraftStore,
  latestVersion,
  readDrafts,
  sketchesOption,
  versionInfo,
} from '../../../drafts/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { byChange } from '../../views/start.ts';
import type { FrameOrigin } from '../draft/frame-src.ts';
import { changedOf, type PageRequest } from '../gallery.ts';
import { type Html, html } from '../html.ts';
import { page } from '../shell.ts';
import type { Skin } from '../skin.ts';
import { cardMenu, changedMark } from '../start/card.ts';
import { startFoot } from '../start/foot.ts';
import { trashTexts } from '../trash/trash-texts.ts';
import { sketchFrame, sketchMiniature } from './sketches-page.ts';

export type SketchesListDeps = {
  drafts: DraftStore;
  t: Translate;
  skin: Skin;
  frame: FrameOrigin;
  /** The running kitvas version, for the foot line. */
  version: string;
};

function cardsOf(deps: SketchesListDeps, host: string): Html[] {
  const { drafts, t } = deps;
  const waiting = readDrafts(drafts).flatMap(({ slug, draft }) => {
    if (draft === null) return [];
    const version = latestVersion(draft);
    const option = sketchesOption(drafts, slug, version);
    if (option === undefined) return [];
    const changed = changedOf(drafts, slug, draft);
    return [{ slug, title: draft.title, version, option, changed }];
  });
  const now = new Date();
  return byChange(waiting).map((item) => {
    const { slug, title, option } = item;
    const info = versionInfo(drafts, slug, item.version);
    const picture = info.built
      ? sketchMiniature(sketchFrame(deps.frame, host, info, option.default)(option.default), title)
      : html`<div class="sketches-box sketches-waiting"><p class="k-quiet">${t('studio.sketches.waiting')}</p></div>`;
    const count = t('studio.sketches.list.count', { count: option.values.length });
    return html`<li class="sketches-tile">${picture}<h2 class="sketches-card-title"><a class="sketches-open" href="/sketches/${slug}">${title}</a></h2><p class="sketches-meta k-meta"><span>${count}</span>${changedMark(t, item.changed, now)}</p>${cardMenu(t, item)}</li>`;
  });
}

export function sketchesListPage(deps: SketchesListDeps, request: PageRequest): string {
  const { t } = deps;
  const title = t('studio.sketches.list.title');
  const cards = cardsOf(deps, request.host);
  const list =
    cards.length === 0
      ? html`<div class="k-empty"><p>${t('studio.sketches.list.empty')}</p><a class="k-btn k-btn-line" href="/">${t('studio.sketches.list.toDrafts')}</a></div>`
      : html`<ul class="sketches-list" role="list">${cards}</ul>`;
  const foot = startFoot({ t, version: deps.version, host: request.host });
  const texts = trashTexts({ t, nonce: request.nonce });
  const body = html`<main class="k-page start sketches sketches-library"><div><header class="lib-head"><h1>${title}</h1></header><p class="sketches-lead">${t('studio.sketches.list.lead')}</p><div data-library-body>${list}</div></div>${foot}${texts}<script type="module" src="/assets/gallery.js"></script></main>`;
  return page({
    title,
    nonce: request.nonce,
    skin: deps.skin,
    nav: { t, current: 'sketches' },
    body,
  });
}
