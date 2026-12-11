// `/`, the start page: the logo block, then every draft in one grid, newest change first, each
// with the small picture the full check wrote for its latest version (or a quiet placeholder), its
// name, kit, version, status and when it changed. The head row has a search (`start/search.ts`)
// and, with two kits or more, a kit menu (`start/kit-menu.ts`); `?kit=<id>` narrows the grid and
// its counts to one kit, and each card's kit name links to that view. Only the "All" view folds
// the grid to two rows (`start/fold.ts`); with no draft the first steps stand in its place.

import { CARD_PICTURE, readChecks } from '../../checks/index.ts';
import {
  type DraftKind,
  type DraftStore,
  draftChangedAt,
  flowSummary,
  listDeleted,
  listDrafts,
  loadDraft,
  versionFolder,
  versionInfo,
} from '../../drafts/index.ts';
import type { KitStore } from '../../kit/index.ts';
import type { FlowsFile, Translate } from '../../shared/index.ts';
import { agoOf, byChange, chosenKit, kitChoices, kitHref } from '../views/start.ts';
import { type DraftStatus, needsAttention, statusLine, versionStatus } from '../views/status.ts';
import { type FrameOrigin, pictureSrc } from './draft/frame-src.ts';
import { type Html, html } from './html.ts';
import { page } from './shell.ts';
import type { Skin } from './skin.ts';
import { kitLabel, startBlock } from './start/block.ts';
import { type FlowCard, flowCards } from './start/flow-cards.ts';
import { foldedGrid, foldState } from './start/fold.ts';
import { startFoot } from './start/foot.ts';
import { kitMenu, kitName, kitWords } from './start/kit-menu.ts';
import { searchField } from './start/search.ts';
import { firstSteps, stepsTitle } from './start/steps.ts';
import { cardDelete, deletedList, utcText } from './trash/trash-list.ts';
import { trashTexts } from './trash/trash-texts.ts';

export type GalleryDeps = {
  drafts: DraftStore;
  /** For the name of the kit the project uses, in the block's facts line. */
  kits: KitStore;
  t: Translate;
  skin: Skin;
  frame: FrameOrigin;
  /** The running kitvas version, for the foot line. */
  version: string;
  /** The id of the kit the project uses; `base` when it chose none. */
  projectKit(): string;
  /** The project's flows, listed under the drafts; none when left out. */
  flows?: (() => FlowsFile) | undefined;
  /** The clock; tests pass their own. */
  now?: () => Date;
};

/** What a page handler passes on from its request. */
export type PageRequest = { query: URLSearchParams; host: string; nonce: string };

type Card = {
  slug: string;
  title: string;
  /** Screen, rework or craft; null for a draft that cannot be read. */
  kind: DraftKind | null;
  version: number;
  status: DraftStatus;
  /** The address of the latest version's card picture; null when that version has none. */
  picture: string | null;
  /** When the draft last changed; null when that cannot be read. */
  changed: Date | null;
  /** The kit the draft names, with its version; null for a draft that cannot be read. */
  kitId: string | null;
  kitVersion: string | null;
  /** The kit's name (its id when the kit is gone); null for a draft that cannot be read. */
  kit: { name: string; gone: boolean } | null;
  /** What the search looks in: title, slug, kit name and id, kind. */
  words: string;
};

/** A draft whose time cannot be read is shown without one, never left off the page. */
export function changedOf(store: DraftStore, slug: string): Date | null {
  try {
    return draftChangedAt(store, slug);
  } catch {
    return null;
  }
}

/**
 * The picture of a version, from the time its check wrote it. The time is taken from the shots
 * folder, which a check empties and fills again, so it is the picture's own.
 */
function pictureOf(deps: GalleryDeps, host: string, slug: string, version: number): string | null {
  const shots = `${versionFolder(version)}/build/shots`;
  if (!deps.drafts.exists(slug, `${shots}/${CARD_PICTURE.file}`)) return null;
  const time = deps.drafts.modifiedAt(slug, shots)?.getTime();
  return time === undefined ? null : pictureSrc(deps.frame, host, { slug, version, time });
}

function cardsOf(deps: GalleryDeps, host: string): Card[] {
  const cards = listDrafts(deps.drafts).map((item): Card => {
    if (!item.valid) {
      return {
        slug: item.slug,
        title: item.slug,
        kind: null,
        version: 0,
        status: { kind: 'unreadable' },
        picture: null,
        changed: null,
        kitId: null,
        kitVersion: null,
        kit: null,
        words: item.slug,
      };
    }
    const info = versionInfo(deps.drafts, item.slug, item.version);
    const checks = info.built ? readChecks(deps.drafts, item.slug, item.version) : undefined;
    const draft = loadDraft(deps.drafts, item.slug);
    const title = item.title ?? item.slug;
    return {
      slug: item.slug,
      title,
      kind: draft.kind,
      version: item.version,
      status: versionStatus(info.built, checks),
      picture: info.built ? pictureOf(deps, host, item.slug, item.version) : null,
      changed: changedOf(deps.drafts, item.slug),
      kitId: draft.kit.id,
      kitVersion: draft.kit.version,
      kit: kitName(deps.kits, draft.kit.id),
      words: [
        title,
        item.slug,
        kitWords(deps.kits, draft.kit.id),
        draft.kind,
        deps.t(`studio.kind.${draft.kind}`),
      ].join(' '),
    };
  });
  return byChange(cards);
}

/** The dot beside a status: the tone the status words already say, grey when there is nothing yet. */
export function dotOf(status: DraftStatus): 'fix' | 'review' | 'good' | null {
  switch (status.kind) {
    case 'unreadable':
      return 'fix';
    case 'notBuilt':
    case 'notChecked':
      return null;
    case 'checked':
      if (status.fix > 0) return 'fix';
      return status.review > 0 ? 'review' : 'good';
  }
}

function statusMark(t: Translate, status: DraftStatus): Html {
  const line = statusLine(status);
  const state = dotOf(status);
  const dot =
    state === null
      ? html`<span class="k-dot"></span>`
      : html`<span class="k-dot" data-state="${state}"></span>`;
  const words = t(line.key, line.params);
  const tone = line.tone === 'quiet' ? 'k-quiet' : `k-${line.tone}`;
  return html`<span class="gallery-status">${dot}<span class="${tone}">${words}</span></span>`;
}

/** When the draft changed, in words, with the exact time in the element. */
function changedMark(t: Translate, changed: Date | null, now: Date): Html {
  if (changed === null) return html``;
  const ago = agoOf(changed, now);
  const iso = changed.toISOString();
  return html`<time datetime="${iso}" title="${utcText(iso)}">${t(ago.key, ago.params)}</time>`;
}

/** The card's picture box: the picture, the placeholder line, or an empty box for an unreadable draft. */
function thumbOf(t: Translate, item: Card): Html {
  if (item.picture !== null) {
    const width = CARD_PICTURE.width * CARD_PICTURE.scale;
    const height = CARD_PICTURE.height * CARD_PICTURE.scale;
    return html`<div class="gallery-thumb"><img class="gallery-picture" src="${item.picture}" alt="" width="${width}" height="${height}" loading="lazy" decoding="async"></div>`;
  }
  if (item.status.kind === 'unreadable') return html`<div class="gallery-thumb" data-empty></div>`;
  return html`<div class="gallery-thumb" data-empty><p class="gallery-nopicture k-quiet">${t('studio.gallery.noPicture')}</p></div>`;
}

/** The kit's name as a link to the view narrowed to it; nothing for a draft that cannot be read. */
function kitLink(t: Translate, item: Card, show: 'all' | 'attention'): Html | '' {
  if (item.kit === null || item.kitId === null) return '';
  const title = item.kit.gone
    ? t('studio.gallery.kit.gone')
    : t('studio.gallery.kit.show', { name: item.kit.name });
  return html`<a class="gallery-kit" href="${kitHref(show, item.kitId)}" title="${title}">${item.kit.name}</a>`;
}

function card(t: Translate, item: Card, now: Date, show: 'all' | 'attention'): Html {
  const thumb = thumbOf(t, item);
  const name =
    item.status.kind === 'unreadable'
      ? html`${item.title}`
      : html`<a class="gallery-name" href="/drafts/${item.slug}">${item.title}</a>`;
  const kind =
    item.kind === null
      ? ''
      : html`<span data-kind="${item.kind}">${t(`studio.kind.${item.kind}`)}</span>`;
  const version =
    item.version > 0
      ? html`<span>${t('studio.page.version', { version: item.version })}</span>`
      : '';
  return html`<li class="gallery-card" data-search="${item.words}">${thumb}<h3>${name}</h3><p class="gallery-meta k-meta">${kitLink(t, item, show)}${kind}${version}${changedMark(t, item.changed, now)}</p>${statusMark(t, item.status)}${cardDelete(t, item.slug, item.title)}</li>`;
}

/** The flows' cards: each opens the player at its start, with the start screen's picture. */
function flowsOf(deps: GalleryDeps, cards: Card[]): FlowCard[] {
  return (deps.flows?.().flows ?? []).map((flow) => {
    const { screens, broken } = flowSummary(deps.drafts, flow);
    const query = new URLSearchParams(
      flow.start.state === undefined ? {} : { state: flow.start.state },
    );
    query.set('flow', flow.id);
    const start = cards.find((item) => item.slug === flow.start.draft);
    return {
      name: flow.name,
      href: `/play/${flow.start.draft}?${query.toString()}`,
      thumb:
        start === undefined
          ? html`<div class="gallery-thumb" data-empty></div>`
          : thumbOf(deps.t, start),
      screens,
      broken,
    };
  });
}

type Shown = 'all' | 'attention' | 'deleted';

/**
 * The filter as a segmented control of links: the current one is `aria-current`. "Deleted" is
 * there only while some draft is deleted (ADR 0064). "All" and "Needs attention" keep the chosen
 * kit; "Deleted" drops it.
 */
function filter(
  t: Translate,
  counts: { all: number; attention: number; deleted: number },
  shown: Shown,
  kit: string | null,
): Html {
  const link = (view: Shown, href: string, label: string): Html =>
    view === shown
      ? html`<a href="${href}" aria-current="true">${label}</a>`
      : html`<a href="${href}">${label}</a>`;
  const all = link('all', kitHref('all', kit), t('studio.gallery.all', { count: counts.all }));
  const needs = link(
    'attention',
    kitHref('attention', kit),
    t('studio.gallery.attention', { count: counts.attention }),
  );
  const gone =
    counts.deleted === 0
      ? ''
      : link(
          'deleted',
          '/?show=deleted',
          t('studio.trash.filterDeleted', { count: counts.deleted }),
        );
  return html`<nav class="k-seg" aria-label="${t('studio.gallery.filter')}">${all}${needs}${gone}</nav>`;
}

export function galleryPage(deps: GalleryDeps, request: PageRequest): string {
  const { t } = deps;
  const title = t('studio.page.title');
  const now = (deps.now ?? (() => new Date()))();
  const cards = cardsOf(deps, request.host);
  const deleted = listDeleted(deps.drafts);
  const asked = request.query.get('show');
  // "Deleted" with nothing deleted shows all the drafts, as an unknown filter does.
  const shown: Shown =
    asked === 'deleted' && deleted.length > 0
      ? 'deleted'
      : asked === 'attention' && cards.length > 0
        ? 'attention'
        : 'all';
  // A kit no draft names shows every draft, as an unknown filter does; "Deleted" ignores the kit.
  const choices = kitChoices(cards, deps.projectKit());
  const kit = shown === 'deleted' ? null : chosenKit(request.query.get('kit'), choices);
  const inKit = kit === null ? cards : cards.filter((item) => item.kitId === kit);
  const attention = inKit.filter((item) => needsAttention(item.status));
  const segments =
    cards.length === 0 && deleted.length === 0
      ? ''
      : filter(
          t,
          { all: inKit.length, attention: attention.length, deleted: deleted.length },
          shown,
          kit,
        );
  const firstRun = shown === 'all' && cards.length === 0;
  const list = shown === 'attention' ? attention : inKit;
  // The search has cards to look in only on the list of drafts.
  const searchable = shown !== 'deleted' && !firstRun && list.length > 0;
  const menu = searchable
    ? kitMenu({
        t,
        kits: deps.kits,
        choices,
        chosen: kit,
        all: cards.length,
        show: shown === 'attention' ? 'attention' : 'all',
      })
    : '';
  const controls =
    segments === '' && !searchable
      ? ''
      : html`<div class="gallery-tools">${searchable ? searchField(t) : ''}${menu}${segments}</div>`;
  let content: Html;
  if (shown === 'deleted') {
    content = deletedList(t, deleted);
  } else if (firstRun) {
    content = firstSteps(t);
  } else if (list.length === 0) {
    content = html`<p class="k-quiet">${t('studio.gallery.calm')}</p>`;
  } else {
    const items = list.map((item) => card(t, item, now, shown));
    const grid =
      shown === 'all'
        ? foldedGrid(t, items)
        : html`<ul class="gallery-grid" role="list">${items}</ul>`;
    content = html`${grid}<p class="k-quiet" data-search-empty hidden>${t('studio.gallery.noMatch')}</p>`;
  }
  const count = cards.length === 0 ? '' : html`<span class="k-count">${inKit.length}</span>`;
  const heading = firstRun ? stepsTitle(t) : html`${title}${count}`;
  const lastSlug = cards.find((item) => item.kind !== null)?.slug ?? null;
  const block = startBlock({
    t,
    nonce: request.nonce,
    kitName: kitLabel(deps.kits, deps.projectKit()),
    drafts: cards.length,
    attention: cards.filter((item) => needsAttention(item.status)).length,
    lastSlug,
  });
  const foot = startFoot({ t, version: deps.version, host: request.host });
  const texts = trashTexts({ t, nonce: request.nonce });
  const body = html`<main class="k-page start">${foldState(request.nonce)}${block}<section class="start-drafts"><header class="gallery-head"><h2>${heading}</h2>${controls}</header><div data-gallery-body>${content}</div></section>${flowCards(t, flowsOf(deps, cards))}${foot}${texts}<script type="module" src="/assets/gallery.js"></script></main>`;
  return page({
    title,
    nonce: request.nonce,
    skin: deps.skin,
    nav: { t, current: 'drafts' },
    body,
  });
}
