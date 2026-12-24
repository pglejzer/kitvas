// The stills the full check writes of a version: the top of its page on a library card, and the top
// of each section in the Insert pane.

import { CARD_PICTURE, SECTION_PICTURE } from '../../../checks/index.ts';
import { type DraftStore, versionFolder } from '../../../drafts/index.ts';
import { type FrameOrigin, pictureSrc } from '../draft/frame-src.ts';
import { type Html, html } from '../html.ts';

export type CardPicture = { src: string; time: number };
type PictureDeps = { drafts: DraftStore; frame: FrameOrigin };

/** A picture of `build/shots/` by its `file` there; `null` when there is none. One `stat`. */
function shotPicture(
  deps: PictureDeps,
  host: string,
  slug: string,
  version: number,
  file: string,
): CardPicture | null {
  const path = `${versionFolder(version)}/build/shots/${file}`;
  const time = deps.drafts.modifiedAt(slug, path)?.getTime();
  if (time === undefined) return null;
  return { src: pictureSrc(deps.frame, host, { slug, version, file, time }), time };
}

/** The card picture of a version; `null` when that version has none. */
export const cardPicture = (
  deps: PictureDeps,
  host: string,
  slug: string,
  version: number,
): CardPicture | null => shotPicture(deps, host, slug, version, CARD_PICTURE.file);

/**
 * The card picture of `version`, else of the nearest version before it that has one; `null` when
 * none has. An older one is right for the little screens of the Share window: a version saved and
 * not checked yet has no picture of its own, and they only have to say which draft it is.
 */
export function lastPicture(
  deps: PictureDeps,
  host: string,
  slug: string,
  version: number,
): CardPicture | null {
  for (let at = version; at >= 1; at -= 1) {
    const picture = cardPicture(deps, host, slug, at);
    if (picture) return picture;
  }
  return null;
}

/** The address of a section's picture, by the section's component; `null` when it has none. */
export const sectionPicture = (
  deps: PictureDeps,
  host: string,
  slug: string,
  version: number,
  component: string,
): string | null =>
  shotPicture(deps, host, slug, version, `${SECTION_PICTURE.folder}/${component}.webp`)?.src ??
  null;

export function pictureImage(src: string): Html {
  const width = CARD_PICTURE.width * CARD_PICTURE.scale;
  const height = CARD_PICTURE.height * CARD_PICTURE.scale;
  return html`<img class="gallery-picture" src="${src}" alt="" width="${width}" height="${height}" loading="lazy" decoding="async">`;
}
