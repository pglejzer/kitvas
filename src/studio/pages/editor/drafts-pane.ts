// The Drafts pane of the left panel: the project's drafts (deleted ones left out) grouped by when
// they changed, as the start page groups them, each a link to its page with its small picture; the
// open one is marked. Works in Preview, Edit and while comparing. `client/studio/shell/drafts.ts`
// filters the rows as the person types (`data-drafts-search`, the groups' `.drafts-group`, the
// rows' `data-search`, `data-drafts-empty`); change both together.

import { type DraftStore, latestVersion, readDrafts } from '../../../drafts/index.ts';
import type { KitStore } from '../../../kit/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { byChange, groupByTime } from '../../views/start.ts';
import type { FrameOrigin } from '../draft/frame-src.ts';
import { changedOf } from '../gallery.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { cardPicture, pictureImage } from '../library/picture.ts';
import { type KitName, kitNames, kitWords } from '../start/kit-name.ts';

export type DraftRow = {
  slug: string;
  title: string;
  version: number;
  changed: Date | null;
  /** The kit the draft names; null for a draft that cannot be read. */
  kit: (KitName & { id: string }) | null;
  /** The address of the latest version's card picture; null when that version has none. */
  picture: string | null;
};

export function draftRows(
  deps: { drafts: DraftStore; kits: KitStore; frame: FrameOrigin },
  host: string,
): DraftRow[] {
  const names = kitNames(deps.kits);
  return byChange(
    readDrafts(deps.drafts).map(({ slug, draft }): DraftRow => {
      if (draft === null) {
        return { slug, title: slug, version: 0, changed: null, kit: null, picture: null };
      }
      const version = latestVersion(draft);
      return {
        slug,
        title: draft.title,
        version,
        changed: changedOf(deps.drafts, slug, draft),
        kit: { id: draft.kit.id, ...names(draft.kit.id) },
        picture: cardPicture(deps, host, slug, version)?.src ?? null,
      };
    }),
  );
}

/** The line under the title: the version, after the kit's name when the drafts use more than one. */
function about(t: Translate, row: DraftRow, kits: boolean): Html | '' {
  if (row.version === 0) return '';
  const text =
    kits && row.kit !== null
      ? t('studio.edit.drafts.kitVersion', { kit: row.kit.name, version: row.version })
      : t('studio.page.version', { version: row.version });
  return html`<span class="k-meta">${text}</span>`;
}

function rowOf(t: Translate, row: DraftRow, open: string, kits: boolean): Html {
  const current = row.slug === open ? html` aria-current="page"` : '';
  const kit = row.kit === null ? '' : ` ${kitWords(row.kit, row.kit.id)}`;
  const picture = row.picture === null ? '' : pictureImage(row.picture);
  return html`<li data-search="${row.title} ${row.slug}${kit}"><a class="drafts-row" href="/drafts/${row.slug}"${current}><span class="drafts-pic">${picture}</span><span class="drafts-text"><span class="drafts-name" title="${row.title}">${row.title}</span>${about(t, row, kits)}</span></a></li>`;
}

export function draftsPane(t: Translate, rows: readonly DraftRow[], open: string, now: Date): Html {
  const label = t('studio.edit.drafts.search');
  const kits = new Set(rows.flatMap((row) => (row.kit === null ? [] : [row.kit.id]))).size > 1;
  const groups = groupByTime(rows, now)
    .filter(({ items }) => items.length > 0)
    .map(
      ({ id, items }) =>
        html`<section class="drafts-group" aria-labelledby="drafts-${id}"><h3 id="drafts-${id}">${t(`studio.library.time.${id}`)}</h3><ul class="drafts-list">${items.map((row) => rowOf(t, row, open, kits))}</ul></section>`,
    );
  return html`<div class="k-pad drafts-head"><div class="k-head"><h2>${t('studio.edit.shell.tab.drafts')}</h2><span class="k-chip">${rows.length}</span></div><label class="k-search">${icon('search')}<input type="search" class="k-field drafts-search" data-drafts-search placeholder="${label}" aria-label="${label}" autocomplete="off" spellcheck="false"></label></div><div class="k-scroll drafts-scroll">${groups}<p class="k-quiet drafts-none" data-drafts-empty hidden>${t('studio.gallery.noMatch')}</p></div>`;
}
