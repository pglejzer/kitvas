// `/`, the start page: a library of the drafts. The left side (`library/side.ts`) holds the search
// and the views and filters, the right side the cards of the view the address asks for
// (`views/start.ts`), grouped by when they changed or sorted by name, each with the small picture
// the full check wrote for its latest version. With no draft and none deleted it is the first run:
// the logo block and the first steps.

import { readChecks } from '../../checks/index.ts';
import {
  type DeletedDraft,
  DRAFT_KINDS,
  type Draft,
  type DraftStore,
  draftChangedAt,
  flowSummary,
  isBuilt,
  latestVersion,
  listDeleted,
  readDrafts,
  sketchesOption,
} from '../../drafts/index.ts';
import type { KitStore } from '../../kit/index.ts';
import type { FlowsFile, Translate } from '../../shared/index.ts';
import {
  byChange,
  byName,
  type DraftsView,
  groupByTime,
  inView,
  kitChoices,
  readView,
  viewHref,
} from '../views/start.ts';
import { versionStatus } from '../views/status.ts';
import type { FrameOrigin } from './draft/frame-src.ts';
import { type Html, html } from './html.ts';
import { icon } from './icons/icon.ts';
import { cardGroups } from './library/groups.ts';
import { cardPicture } from './library/picture.ts';
import { librarySide, type SideGroup, type SideLink } from './library/side.ts';
import { page } from './shell.ts';
import type { Skin } from './skin.ts';
import { startBlock, startSwitch } from './start/block.ts';
import { type Card, card } from './start/card.ts';
import { flowCard } from './start/flow-cards.ts';
import { startFoot } from './start/foot.ts';
import { type KitName, kitNames, kitWords } from './start/kit-name.ts';
import { firstSteps, stepsTitle } from './start/steps.ts';
import { deletedList } from './trash/trash-list.ts';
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
  /** The project's flows, for the Flows view; none when left out. */
  flows?: (() => FlowsFile) | undefined;
  /** The clock; tests pass their own. */
  now?: () => Date;
};

/** What a page handler passes on from its request. */
export type PageRequest = { query: URLSearchParams; host: string; nonce: string };

/** A draft whose time cannot be read is shown without one, never left off the page. */
export function changedOf(store: DraftStore, slug: string, draft: Draft): Date | null {
  try {
    return draftChangedAt(store, slug, draft);
  } catch {
    return null;
  }
}

function cardsOf(deps: GalleryDeps, host: string, names: (id: string) => KitName): Card[] {
  // A draft that is still sketches stands on `/sketches`, not here.
  const listed = readDrafts(deps.drafts).filter(
    ({ slug, draft }) => draft === null || !sketchesOption(deps.drafts, slug, latestVersion(draft)),
  );
  const cards = listed.map(({ slug, draft }): Card => {
    if (draft === null) {
      return {
        slug,
        title: slug,
        kind: null,
        version: 0,
        status: { kind: 'unreadable' },
        picture: null,
        changed: null,
        kitId: null,
        kit: null,
        words: slug,
      };
    }
    const version = latestVersion(draft);
    const built = isBuilt(deps.drafts, slug, version);
    const checks = built ? readChecks(deps.drafts, slug, version) : undefined;
    const kit = names(draft.kit.id);
    return {
      slug,
      title: draft.title,
      kind: draft.kind,
      version,
      status: versionStatus(built, checks),
      picture: built ? (cardPicture(deps, host, slug, version)?.src ?? null) : null,
      changed: changedOf(deps.drafts, slug, draft),
      kitId: draft.kit.id,
      kit,
      words: [
        draft.title,
        slug,
        kitWords(kit, draft.kit.id),
        draft.kind,
        deps.t(`studio.kind.${draft.kind}`),
      ].join(' '),
    };
  });
  return byChange(cards);
}

/** The flows' cards: each opens the player at its start, with the start screen's picture. */
function flowCardsOf(deps: GalleryDeps, flows: FlowsFile['flows'], cards: Card[]): Html[] {
  return flows.map((flow) => {
    const { screens, broken } = flowSummary(deps.drafts, flow);
    const query = new URLSearchParams(
      flow.start.state === undefined ? {} : { state: flow.start.state },
    );
    query.set('flow', flow.id);
    return flowCard(deps.t, {
      name: flow.name,
      href: `/play/${flow.start.draft}?${query.toString()}`,
      start: cards.find((item) => item.slug === flow.start.draft),
      screens,
      broken,
    });
  });
}

type Library = {
  view: DraftsView;
  cards: Card[];
  flows: FlowsFile['flows'];
  deleted: DeletedDraft[];
  names: (id: string) => KitName;
};

/**
 * The views, then the types and the kits of the left side. A view link drops the type and the kit
 * and counts every draft; a type or kit link keeps the rest of the view and counts the drafts the
 * other filters leave.
 */
function sideGroups(deps: GalleryDeps, library: Library): SideGroup[] {
  const { t } = deps;
  const { view, cards, flows, deleted, names } = library;
  const toView = (
    show: DraftsView['show'],
    label: string,
    count: number,
    current: boolean,
  ): SideLink => ({
    href: viewHref({ show, kind: null, kit: null, sort: view.sort }),
    label: t(label),
    count,
    current,
  });
  const views = [
    toView(
      'all',
      'studio.library.view.all',
      cards.length,
      view.show === 'all' && view.kind === null && view.kit === null,
    ),
    toView(
      'attention',
      'studio.library.view.attention',
      inView(cards, { show: 'attention', kind: null, kit: null }).length,
      view.show === 'attention',
    ),
  ];
  if (flows.length > 0) {
    views.push(toView('flows', 'studio.flows.title', flows.length, view.show === 'flows'));
  }
  if (deleted.length > 0) {
    const current = view.show === 'deleted';
    views.push(toView('deleted', 'studio.library.view.deleted', deleted.length, current));
  }

  const show = view.show === 'attention' ? 'attention' : 'all';
  /** One link of a filter; none when it would show nothing, unless it is the chosen one. */
  const filter = (
    change: { kind: DraftsView['kind'] } | { kit: string | null },
    current: boolean,
    label: string,
    note: string | undefined,
  ): SideLink[] => {
    const kept: DraftsView = { ...view, show, ...change };
    const count = inView(cards, kept).length;
    if (count === 0 && !current) return [];
    const off = 'kind' in change ? { kind: null } : { kit: null };
    const href = viewHref(current ? { ...kept, ...off } : kept);
    return [{ href, label, count, current, note }];
  };
  const kinds = DRAFT_KINDS.filter((kind) => cards.some((item) => item.kind === kind));
  const types = kinds.flatMap((kind) => {
    const current = view.kind === kind;
    const note = current ? t('studio.library.type.every') : undefined;
    return filter({ kind }, current, t(`studio.library.type.${kind}`), note);
  });
  const choices = kitChoices(cards, deps.projectKit());
  const kits = choices.flatMap(({ id }) => {
    const current = view.kit === id;
    const { name, gone } = names(id);
    const every = current ? t('studio.library.kit.every') : undefined;
    return filter({ kit: id }, current, name, gone ? t('studio.gallery.kit.gone') : every);
  });
  return [
    { title: null, links: views },
    { title: t('studio.library.type.title'), links: kinds.length < 2 ? [] : types },
    { title: t('studio.library.kit.title'), links: choices.length < 2 ? [] : kits },
  ];
}

function sortMenu(t: Translate, view: DraftsView): Html {
  const items = (['changed', 'name'] as const).map((sort) => {
    const current = view.sort === sort ? html` aria-current="true"` : '';
    return html`<a class="k-menu-item" href="${viewHref({ ...view, sort })}"${current}>${t(`studio.library.sort.${sort}`)}</a>`;
  });
  return html`<details class="bar-menu lib-menu"><summary class="k-btn k-btn-line">${t(`studio.library.sort.${view.sort}`)}${icon('chevron-down')}</summary><div class="k-pop k-menu bar-list bar-list-end" aria-label="${t('studio.library.sort.label')}">${items}</div></details>`;
}

/** "New draft": the start switch of the first run's block, in a popover. */
function newDraft(t: Translate): Html {
  return html`<details class="bar-menu lib-menu lib-new"><summary class="k-btn k-btn-primary">${icon('plus')}${t('studio.library.new')}</summary><div class="k-pop bar-list bar-list-end">${startSwitch(t)}</div></details>`;
}

const grid = (title: string, cards: readonly Html[]): Html =>
  html`<h2 class="k-sr">${title}</h2><ul class="lib-grid" role="list">${cards}</ul>`;

/** The drafts of a view: by time in groups, or by name in one grid. */
function draftCards(t: Translate, list: Card[], view: DraftsView, now: Date): Html {
  const cardOf = (item: Card): Html => card(t, item, now, view);
  if (view.sort === 'name') return grid(t('studio.library.view.all'), byName(list).map(cardOf));
  return cardGroups(
    t,
    groupByTime(list, now).map(({ id, items }) => ({
      id,
      title: t(`studio.library.time.${id}`),
      cards: items.map(cardOf),
    })),
  );
}

/** The library: the side, the head with its actions and the body the page's script swaps. */
function libraryOf(deps: GalleryDeps, library: Library, now: Date): Html {
  const { t } = deps;
  const { view, cards, flows } = library;
  let content: Html;
  let sort: Html | '' = '';
  if (view.show === 'deleted') {
    content = deletedList(t, library.deleted);
  } else if (view.show === 'flows') {
    content = grid(t('studio.flows.title'), flowCardsOf(deps, flows, cards));
  } else if (cards.length === 0) {
    content = html`<h2>${stepsTitle(t)}</h2>${firstSteps(t)}`;
  } else {
    const list = inView(cards, view);
    if (list.length === 0) {
      const key = view.show === 'attention' ? 'studio.gallery.calm' : 'studio.library.none';
      content = html`<p class="k-quiet">${t(key)}</p>`;
    } else {
      sort = sortMenu(t, view);
      content = draftCards(t, list, view, now);
    }
  }
  const side = librarySide({
    search: t('studio.gallery.search'),
    label: t('studio.gallery.filter'),
    groups: sideGroups(deps, library),
  });
  return html`${side}<div class="lib-main"><header class="lib-head"><h1>${t('studio.page.title')}</h1><div class="lib-actions">${sort}${newDraft(t)}</div></header><div data-library-body>${content}<p class="k-quiet" data-search-empty hidden>${t('studio.gallery.noMatch')}</p></div></div>`;
}

export function galleryPage(deps: GalleryDeps, request: PageRequest): string {
  const { t } = deps;
  const now = (deps.now ?? (() => new Date()))();
  const names = kitNames(deps.kits);
  const cards = cardsOf(deps, request.host, names);
  const deleted = listDeleted(deps.drafts);
  const flows = deps.flows?.().flows ?? [];
  const view = readView(request.query, {
    drafts: cards,
    flows: flows.length > 0,
    deleted: deleted.length > 0,
  });
  const firstRun = cards.length === 0 && deleted.length === 0;
  const content = firstRun
    ? html`${startBlock({ t, nonce: request.nonce, kitName: names(deps.projectKit()).name })}<section class="start-drafts"><h2>${stepsTitle(t)}</h2>${firstSteps(t)}</section>`
    : libraryOf(deps, { view, cards, flows, deleted, names }, now);
  const classes = firstRun ? 'k-page start' : 'k-page start library';
  const foot = startFoot({ t, version: deps.version, host: request.host });
  const texts = trashTexts({ t, nonce: request.nonce });
  const body = html`<main class="${classes}">${content}${foot}${texts}<script type="module" src="/assets/gallery.js"></script></main>`;
  return page({
    title: t('studio.page.title'),
    nonce: request.nonce,
    skin: deps.skin,
    nav: { t, current: 'drafts' },
    body,
  });
}
