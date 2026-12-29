// A draft's card on the start page: the picture, the title that covers the card as its link, one
// line about it, a tag on the picture only when something is wrong, and a menu on its corner.
// `client/studio/trash/` works Delete, `client/studio/ui/copy.ts` the copy button: change the
// markup and the scripts together.

import type { DraftKind } from '../../../drafts/index.ts';
import type { Translate } from '../../../shared/index.ts';
import { agoOf, type DraftsView, viewHref } from '../../views/start.ts';
import { type DraftStatus, statusLine } from '../../views/status.ts';
import { type Html, html } from '../html.ts';
import { icon } from '../icons/icon.ts';
import { pictureImage } from '../library/picture.ts';
import { utcText } from '../trash/trash-list.ts';
import type { KitName } from './kit-name.ts';

export type Card = {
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
  /** The kit the draft names; null for a draft that cannot be read. */
  kitId: string | null;
  /** The kit's name (its id when the kit is gone); null for a draft that cannot be read. */
  kit: KitName | null;
  /** What the search looks in: title, slug, kit name and id, kind. */
  words: string;
};

/**
 * The picture box of a card: the picture, the line that says there is none yet, or an empty box for
 * a draft that cannot be read or is not there. `wrong` is the tag on the box; none when empty.
 */
export function thumbBox(
  t: Translate,
  item: Pick<Card, 'picture' | 'status'> | undefined,
  wrong: string,
): Html {
  const tag = wrong === '' ? '' : html`<span class="card-tag">${wrong}</span>`;
  const picture = item?.picture ?? null;
  if (picture !== null) {
    return html`<div class="gallery-thumb">${pictureImage(picture)}${tag}</div>`;
  }
  const line =
    item === undefined || item.status.kind === 'unreadable'
      ? ''
      : html`<p class="gallery-nopicture k-quiet">${t('studio.gallery.noPicture')}</p>`;
  return html`<div class="gallery-thumb" data-empty>${line}${tag}</div>`;
}

/** The kit's name as a link to the view narrowed to it; nothing for a draft that cannot be read. */
function kitLink(t: Translate, item: Card, view: DraftsView): Html | '' {
  if (item.kit === null || item.kitId === null) return '';
  const note = item.kit.gone
    ? t('studio.gallery.kit.gone')
    : t('studio.gallery.kit.show', { name: item.kit.name });
  const href = viewHref({ ...view, kit: item.kitId });
  return html`<a class="gallery-kit" href="${href}" title="${note}">${item.kit.name}</a>`;
}

/** When the draft changed, in words, with the exact time in the element. */
export function changedMark(t: Translate, changed: Date | null, now: Date): Html | '' {
  if (changed === null) return '';
  const ago = agoOf(changed, now);
  const iso = changed.toISOString();
  return html`<time datetime="${iso}" title="${utcText(iso)}">${t(ago.key, ago.params)}</time>`;
}

/** The copy entry of a draft's card: the command that opens it in the editor. */
function copyItem(t: Translate, slug: string): Html {
  return html`<div class="k-cmd card-copy"><code>/kitvas:edit ${slug}</code><button type="button" class="k-menu-item" data-copy data-text-copied="${t('studio.page.copied')}">${icon('copy')}<span>${t('studio.library.card.copy')}</span></button><span class="k-sr" role="status" data-copy-status></span></div>`;
}

/** A card's menu: Delete, after the entries the card has of its own. */
export function cardMenu(
  t: Translate,
  item: Pick<Card, 'slug' | 'title'>,
  before: Html | '' = '',
): Html {
  const actions = t('studio.library.card.actions', { title: item.title });
  const remove = html`<button type="button" class="k-menu-item trash-danger" data-trash-delete data-slug="${item.slug}" data-title="${item.title}">${icon('trash')}<span>${t('studio.library.card.delete')}</span></button>`;
  return html`<details class="bar-menu card-menu"><summary class="k-icon-btn" aria-label="${actions}">${icon('more')}</summary><div class="k-pop k-menu bar-list bar-list-end">${before}${remove}</div></details>`;
}

export function card(t: Translate, item: Card, now: Date, view: DraftsView): Html {
  const line = statusLine(item.status);
  const wrong = line.tone === 'fix' ? t(line.key, line.params) : '';
  const name =
    item.status.kind === 'unreadable'
      ? html`${item.title}`
      : html`<a class="gallery-name" href="/drafts/${item.slug}">${item.title}</a>`;
  const kind =
    item.kind === null || item.kind === 'screen'
      ? ''
      : html`<span data-kind="${item.kind}">${t(`studio.kind.${item.kind}`)}</span>`;
  const version =
    item.version > 0
      ? html`<span class="card-version">${t('studio.library.card.version', { version: item.version })}</span>`
      : '';
  return html`<li class="gallery-card" data-search="${item.words}">${thumbBox(t, item, wrong)}<h3 title="${item.title}">${name}</h3><p class="gallery-meta k-meta">${kitLink(t, item, view)}${kind}${version}${changedMark(t, item.changed, now)}</p>${cardMenu(t, item, copyItem(t, item.slug))}</li>`;
}
