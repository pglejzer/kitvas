// The Drafts pane of the left panel: the project's drafts as the start page lists them (newest
// change first, deleted ones left out), the open one marked, each a link to its page. Works in
// Preview, Edit and while comparing. `client/studio/shell/drafts.ts` filters the rows as the person
// types (`data-drafts-search`, the rows' `data-search`, `data-drafts-empty`); change both together.

import { type DraftStore, latestVersion, readDrafts } from '../../../drafts/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { byChange } from '../../views/start.ts';
import { changedOf } from '../gallery.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';

export type DraftRow = { slug: string; title: string; version: number; changed: Date | null };

export function draftRows(store: DraftStore): DraftRow[] {
  return byChange(
    readDrafts(store).map(({ slug, draft }) =>
      draft === null
        ? { slug, title: slug, version: 0, changed: null }
        : {
            slug,
            title: draft.title,
            version: latestVersion(draft),
            changed: changedOf(store, slug, draft),
          },
    ),
  );
}

function rowOf(t: Translate, row: DraftRow, open: string): Html {
  const current = row.slug === open ? html` aria-current="page"` : '';
  const version =
    row.version > 0
      ? html`<span class="k-meta">${t('studio.page.version', { version: row.version })}</span>`
      : '';
  return html`<li data-search="${row.title} ${row.slug}"><a class="drafts-row" href="/drafts/${row.slug}"${current}><span class="drafts-name">${row.title}</span>${version}</a></li>`;
}

export function draftsPane(t: Translate, rows: readonly DraftRow[], open: string): Html {
  const label = t('studio.edit.drafts.search');
  return html`<div class="k-pad drafts-head"><div class="k-head"><h2>${t('studio.edit.shell.tab.drafts')}</h2><span class="k-chip">${rows.length}</span></div><label class="k-search">${icon('search')}<input type="search" class="k-field drafts-search" data-drafts-search placeholder="${label}" aria-label="${label}" autocomplete="off" spellcheck="false"></label></div><div class="k-scroll drafts-scroll"><ul class="drafts-list">${rows.map((row) => rowOf(t, row, open))}</ul><p class="k-quiet drafts-none" data-drafts-empty hidden>${t('studio.gallery.noMatch')}</p></div>`;
}
