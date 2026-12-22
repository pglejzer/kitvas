// The still on a library card: the top of the draft's page, written by the full check.

import { CARD_PICTURE } from '../../../checks/index.ts';
import { type DraftStore, versionFolder } from '../../../drafts/index.ts';
import { type FrameOrigin, pictureSrc } from '../draft/frame-src.ts';
import { type Html, html } from '../html.ts';

export type CardPicture = { src: string; time: number };

/** The card picture of a version; `null` when that version has none. One `stat` a draft. */
export function cardPicture(
  deps: { drafts: DraftStore; frame: FrameOrigin },
  host: string,
  slug: string,
  version: number,
): CardPicture | null {
  const file = `${versionFolder(version)}/build/shots/${CARD_PICTURE.file}`;
  const time = deps.drafts.modifiedAt(slug, file)?.getTime();
  if (time === undefined) return null;
  return { src: pictureSrc(deps.frame, host, { slug, version, time }), time };
}

export function pictureImage(src: string): Html {
  const width = CARD_PICTURE.width * CARD_PICTURE.scale;
  const height = CARD_PICTURE.height * CARD_PICTURE.scale;
  return html`<img class="gallery-picture" src="${src}" alt="" width="${width}" height="${height}" loading="lazy" decoding="async">`;
}
