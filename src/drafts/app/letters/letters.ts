// Use case: `kitvas craft letters <slug>`, the name of a logo set in a typeface and kept as outlines
// in `v<N>/letters/`, so the word mark needs no font where it is used (ADR 0170).

import { join } from 'node:path';
import { KitvasError, type Translate } from '../../../shared/index.ts';
import { latestVersion, serializeJson } from '../../domain/draft.ts';
import { letterFileName, lettersOf, lettersSvg } from '../../domain/letters.ts';
import { versionFolder } from '../../domain/names.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import type { FontReader } from '../../ports/font-reader.ts';
import { requireCraft } from '../craft-pick.ts';
import { loadDraft } from '../load-draft.ts';

export type LettersInput = { slug: string; text: string; font: string; weight: number };

export type LettersWritten = {
  slug: string;
  version: number;
  /** Absolute paths of the letters and of the picture of the whole word. */
  json: string;
  svg: string;
  /** The font's family and the weight the letters have. */
  font: string;
  weight: number;
  /** The open licence the font names; null when kitvas cannot tell. */
  licence: string | null;
};

/** Not craft is `DRAFT_KIND`, a craft draft of no logo `USAGE`; what the font lacks comes from the reader. */
export async function writeLetters(
  deps: { drafts: DraftStore; read: FontReader; t: Translate },
  { slug, text, font, weight }: LettersInput,
): Promise<LettersWritten> {
  const { drafts, read, t } = deps;
  const draft = loadDraft(drafts, slug);
  const { subject } = requireCraft(draft);
  if (subject !== 'logo') {
    throw new KitvasError('USAGE', { detail: t('craft.letters.notLogo', { slug, subject }) });
  }
  const letters = lettersOf(text, await read(font, weight, text));
  const version = latestVersion(draft);
  const path = `${versionFolder(version)}/letters/${letterFileName(letters)}`;
  drafts.writeText(slug, `${path}.json`, serializeJson(letters));
  drafts.writeText(slug, `${path}.svg`, lettersSvg(letters));
  return {
    slug,
    version,
    json: join(drafts.dir(slug), `${path}.json`),
    svg: join(drafts.dir(slug), `${path}.svg`),
    font: letters.font,
    weight: letters.weight,
    licence: letters.licence,
  };
}
