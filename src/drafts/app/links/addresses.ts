// The addresses a draft's pages link to, read from the text of a version's TSX on each read:
// `href="/…"` in markup and `href: '/…'` in data. One that code puts together cannot be read.

import { cutAddress } from '../../../shared/index.ts';
import { versionFolder } from '../../domain/names.ts';
import type { DraftStore } from '../../ports/draft-store.ts';

const ADDRESS = /(?<![\w-])href\s*[=:]\s*(["'])(\/(?!\/)[^"'\n]*)\1/g;

/** Each address once, `?…` and `#…` left out, in the order of the files and their lines. */
export function pageAddresses(drafts: DraftStore, slug: string, version: number): string[] {
  const folder = `${versionFolder(version)}/src/tsx`;
  const found = drafts
    .files(slug, folder)
    .filter((file) => file.endsWith('.tsx'))
    .flatMap((file) =>
      [...(drafts.readText(slug, `${folder}/${file}`) ?? '').matchAll(ADDRESS)].map((match) =>
        cutAddress(match[2] ?? ''),
      ),
    );
  return [...new Set(found)];
}
