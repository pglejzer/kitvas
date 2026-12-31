// `/kit`: the library of kits. Filters on the left, a card for each kit on the right, the project's
// kit first, with the pictures of the drafts made with it when there are any. The kits a filter
// leaves out are in the page too, shown only while words are typed: the search finds every kit.

import { type DraftStore, latestVersion, readDrafts } from '../../../drafts/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { kitColors } from '../../views/kit-colors.ts';
import { kitLibrary, type LibraryKit, originOf } from '../../views/kit-library.ts';
import { sourceLine } from '../../views/kit-status.ts';
import { type Html, html, trusted } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { BY_HAND } from '../info/layout.ts';
import { cardGroups } from '../library/groups.ts';
import { type CardPicture, cardPicture, pictureImage } from '../library/picture.ts';
import { librarySide } from '../library/side.ts';
import { page } from '../shell.ts';
import { commandBox } from '../states/command.ts';
import { type Entry, entries } from './kit-list.ts';
import { type KitPageDeps, type KitRequest, pageEnd } from './kit-page.ts';

type ListDeps = KitPageDeps & { drafts: DraftStore };
type ListRequest = KitRequest & { query: URLSearchParams };

/** The latest version of a draft. */
type Made = { slug: string; version: number };
type Row = LibraryKit & { entry: Entry; made: Made[] };

/** How many colour dots a card shows. */
const DOTS = 5;

function rowsOf(deps: ListDeps): Row[] {
  const made = new Map<string, Made[]>();
  for (const { slug, draft } of readDrafts(deps.drafts)) {
    if (draft === null) continue;
    const list = made.get(draft.kit.id) ?? [];
    list.push({ slug, version: latestVersion(draft) });
    made.set(draft.kit.id, list);
  }
  return entries(deps.kits).map((entry): Row => {
    const drafts = made.get(entry.id) ?? [];
    const read = entry.kind === 'kit';
    return {
      id: entry.id,
      name: read ? entry.name : entry.id,
      origin: read ? originOf(entry.source) : null,
      drafts: drafts.length,
      problem: !read || entry.problems > 0,
      entry,
      made: drafts,
    };
  });
}

/** The pictures of the drafts made with a kit, newest first. */
function picturesOf(deps: ListDeps, host: string, made: readonly Made[]): CardPicture[] {
  return made
    .flatMap(({ slug, version }) => cardPicture(deps, host, slug, version) ?? [])
    .sort((a, b) => b.time - a.time);
}

/** Three pictures or the newest alone, with the tag on them. */
function pictureBox(pictures: readonly CardPicture[], tag: Html | ''): Html {
  const shown = pictures.slice(0, pictures.length >= 3 ? 3 : 1);
  const images = shown.map((picture) => pictureImage(picture.src));
  return html`<div class="kit-lib-picture">${images}${tag}</div>`;
}

function tagOf(t: Translate, entry: Entry): Html | '' {
  if (entry.kind === 'kit' && entry.problems === 0) return '';
  const words =
    entry.kind === 'kit'
      ? t('studio.kit.problems', { count: entry.problems })
      : t('studio.kit.unreadable');
  return html`<p class="kit-lib-tag k-fix">${words}</p>`;
}

function draftsWords(t: Translate, count: number): string {
  const key = count === 1 ? 'studio.kit.card.drafts.one' : 'studio.kit.card.drafts.many';
  return t(key, { count });
}

function card(
  t: Translate,
  row: Row,
  { pictures, colors }: { pictures: CardPicture[]; colors: string[] },
): Html {
  const { entry } = row;
  const words = [row.id];
  // A kit without drafts stands under a heading that says so.
  const facts = row.drafts === 0 ? [] : [draftsWords(t, row.drafts)];
  if (entry.kind === 'kit') {
    const line = sourceLine(entry.source);
    words.unshift(entry.name);
    words.push(t(line.key, line.params));
    const key = entry.components === 1 ? 'one' : 'many';
    facts.unshift(t(`studio.kit.fact.components.${key}`, { count: entry.components }));
    facts.push(entry.version);
  }
  const dots =
    colors.length === 0
      ? ''
      : html`<span class="kit-lib-dots" aria-hidden="true">${colors.map((color) => html`<span data-color="${color}"></span>`)}</span>`;
  const tag = tagOf(t, entry);
  // With no picture to sit on, the tag stands under the facts.
  const [picture, under] = pictures.length === 0 ? ['', tag] : [pictureBox(pictures, tag), ''];
  const meta = facts.map((fact) => html`<span>${fact}</span>`);
  return html`<li class="kit-lib-card" data-search="${words.join(' ')}">${picture}<div class="kit-lib-text"><div class="kit-lib-head"><h3><a href="/kit/${row.id}">${row.name}</a></h3>${dots}</div><p class="kit-lib-meta k-meta">${meta}</p>${under}</div></li>`;
}

/** The two commands that get a kit: learn one, and use one. */
function learnMenu(t: Translate): Html {
  const way = (command: string, line: string): Html =>
    html`<div class="kit-learn-way">${commandBox(t, command, { copy: true })}<p class="k-meta">${line}</p></div>`;
  const ways = [
    way('/kitvas:learn', t('studio.kit.add.learn')),
    way(`${BY_HAND} kit use <id>`, t('studio.kit.add.use')),
  ];
  return html`<details class="bar-menu lib-menu lib-new"><summary class="k-btn k-btn-primary">${icon('plus')}${t('studio.kit.learn')}</summary><div class="k-pop bar-list bar-list-end kit-learn">${ways}</div></details>`;
}

export function kitListPage(deps: ListDeps, request: ListRequest): string {
  const { t } = deps;
  const title = t('studio.kit.title');
  const library = kitLibrary(rowsOf(deps), request.query, deps.projectKit());

  const colorsUsed = new Set<string>();
  const cardOf = (row: Row): Html => {
    const colors = row.entry.kind === 'kit' ? kitColors(row.entry.tokens).slice(0, DOTS) : [];
    for (const color of colors) colorsUsed.add(color);
    const pictures = picturesOf(deps, request.host, row.made);
    return card(t, row, { pictures, colors });
  };
  const groups = cardGroups(t, [
    { id: 'chosen', title: t('studio.kit.usedBy'), cards: library.chosen.map(cardOf) },
    { id: 'used', title: t('studio.kit.view.drafts'), cards: library.used.map(cardOf) },
    { id: 'unused', title: t('studio.kit.group.unused'), cards: library.unused.map(cardOf) },
  ]);
  const others = cardGroups(t, [
    { id: 'others', title: t('studio.kit.group.others'), cards: library.others.map(cardOf) },
  ]);

  const side = librarySide({
    search: t('studio.kit.library.search'),
    label: t('studio.kit.library.filters'),
    groups: [
      {
        title: null,
        links: library.views.map(({ key, ...link }) => ({
          ...link,
          label: t(`studio.kit.view.${key}`),
        })),
      },
      {
        title: t('studio.kit.from.title'),
        links: library.origins.map(({ key, ...link }) => ({
          ...link,
          label: t(`studio.kit.from.${key}`),
          note: link.current ? t('studio.kit.from.every') : undefined,
        })),
      },
    ],
  });

  const rules = [...colorsUsed]
    .map((color) => `[data-color="${color}"] { background: ${color}; }`)
    .join('\n');
  const style = html`<style nonce="${request.nonce}">${trusted(rules)}</style>`;
  const head = html`<header class="lib-head"><h1>${title}</h1><div class="lib-actions">${learnMenu(t)}</div></header>`;
  const body = html`<div data-library-body>${groups}<div data-search-only>${others}</div><p class="k-quiet" data-search-empty hidden>${t('studio.kit.library.noMatch')}</p></div>`;
  return page({
    title,
    nonce: request.nonce,
    skin: deps.skin,
    nav: { t, current: 'kit' },
    body: html`${style}<main class="k-page start library kit-page kit-library">${side}<div class="lib-main">${head}${body}</div>${pageEnd(deps, request)}</main>`,
  });
}
