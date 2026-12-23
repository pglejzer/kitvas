// Use case: `kitvas rework images`. Saves the pictures a rework's original shows into the latest
// version's `src/img/` (ADR 0045): the page is opened again at the phone and laptop widths under
// the same policy as the capture, and the bytes are the ones the page's own answers carried.

import { join } from 'node:path';
import {
  type DraftStore,
  latestVersion,
  loadDraft,
  MAX_IMAGE_BYTES,
  safeImageName,
  sniffImageType,
  versionFolder,
} from '../../../drafts/index.ts';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { VIEWPORTS } from '../../domain/page/page.ts';
import type { PagePicture } from '../../domain/rework/inventory.ts';
import { scanPolicy } from '../../domain/scan/addresses.ts';
import type { Browser } from '../../ports/browser.ts';
import { reworkBefore, writeBefore } from '../before.ts';

export type SavePicturesDeps = {
  drafts: DraftStore;
  browser: Browser;
  /** All addresses of a host name; rejects when it does not resolve. */
  lookup(host: string): Promise<string[]>;
  /** Writes a binary file at an absolute path, creating folders. */
  writeFile(path: string, bytes: Uint8Array): void;
  t: Translate;
};

export type SavePicturesInput = { slug: string; allowPrivate: boolean };

/** Why a picture was not saved: no stored image type, too large, or never sent by the page. */
export type LeftReason = 'type' | 'size' | 'missing';

export type SavePicturesResult = {
  slug: string;
  version: number;
  saved: { file: string; src: string }[];
  left: { src: string; reason: LeftReason }[];
};

/** The file name an address suggests: the last part of its path. */
function nameOf(src: string): string {
  return new URL(src).pathname.split('/').pop() ?? '';
}

/** The bytes of each wanted address, the page opened at each width until none is missing. */
async function fetchAll(
  deps: SavePicturesDeps,
  url: string,
  wanted: string[],
  allowPrivate: boolean,
): Promise<Map<string, Uint8Array>> {
  const policy = scanPolicy(deps.lookup, allowPrivate);
  const found = new Map<string, Uint8Array>();
  const session = await deps.browser.open('web');
  try {
    const { fetchPictures } = session;
    if (!fetchPictures) throw new KitvasError('BROWSER_MISSING');
    for (const { width, height } of VIEWPORTS) {
      const missing = wanted.filter((src) => !found.has(src));
      if (missing.length === 0) break;
      const ask = { url, width, height, wanted: missing, policy };
      const report = await fetchPictures.call(session, ask);
      if (report.state === 'blocked') throw new KitvasError('SCAN_BLOCKED', { url: report.url });
      if (report.state === 'failed') {
        throw new KitvasError('SCAN_FAILED', { url, detail: report.error });
      }
      for (const { src, bytes } of report.pictures) found.set(src, bytes);
    }
  } finally {
    await session.close();
  }
  return found;
}

/**
 * Saves each picture of the original that has no file yet. A rework made from images has no page
 * to open, and one made before pictures were read has none to save: both are usage errors.
 */
export async function savePictures(
  deps: SavePicturesDeps,
  input: SavePicturesInput,
): Promise<SavePicturesResult> {
  const { slug } = input;
  const before = reworkBefore(deps.drafts, slug);
  const { url } = before.source;
  if (before.source.source !== 'url' || url === null) {
    throw new KitvasError('USAGE', { detail: deps.t('rework.images.noPage', { slug }) });
  }
  const pictures = before.inventory.pictures ?? [];
  if (pictures.length === 0) {
    throw new KitvasError('USAGE', { detail: deps.t('rework.images.none', { slug }) });
  }
  const version = latestVersion(loadDraft(deps.drafts, slug));
  const result: SavePicturesResult = { slug, version, saved: [], left: [] };
  const todo = pictures.filter((picture) => picture.file === undefined);
  if (todo.length === 0) return result;

  const found = await fetchAll(
    deps,
    url,
    todo.map((picture) => picture.src),
    input.allowPrivate,
  );
  const folder = `${versionFolder(version)}/src/img`;
  const taken = new Set(pictures.flatMap((picture) => (picture.file ? [picture.file] : [])));
  const files = new Map<string, string>();
  for (const { src } of todo) {
    const bytes = found.get(src);
    if (bytes === undefined) {
      result.left.push({ src, reason: 'missing' });
      continue;
    }
    const type = sniffImageType(bytes);
    if (bytes.length > MAX_IMAGE_BYTES || type === null) {
      result.left.push({ src, reason: type === null ? 'type' : 'size' });
      continue;
    }
    let file = safeImageName(nameOf(src), type, taken);
    // A file the person put there themselves is never written over.
    while (deps.drafts.exists(slug, `${folder}/${file}`)) {
      taken.add(file);
      file = safeImageName(nameOf(src), type, taken);
    }
    taken.add(file);
    deps.writeFile(join(deps.drafts.dir(slug), folder, file), bytes);
    files.set(src, file);
    result.saved.push({ file, src });
  }
  const saved = (picture: PagePicture): PagePicture => {
    const file = files.get(picture.src);
    return file === undefined ? picture : { ...picture, file };
  };
  writeBefore(deps.drafts, slug, {
    inventory: { ...before.inventory, pictures: pictures.map(saved) },
  });
  return result;
}
