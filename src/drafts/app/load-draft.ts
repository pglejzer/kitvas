// Use cases: read one draft, read or list all drafts, write draft.json and the small files kitvas
// keeps in a draft (notes, locks, accepted findings, links, renames, requests).

import { join } from 'node:path';
import { KitvasError, requireReadable, type Zod } from '../../shared/index.ts';
import { type Draft, latestVersion, parseDraft, serializeJson } from '../domain/draft.ts';
import type { DraftStore } from '../ports/draft-store.ts';

export type DraftListItem = {
  slug: string;
  title: string | null;
  kit: string | null;
  /** `null` when the draft cannot be read. */
  kind: Draft['kind'] | null;
  /** Latest version, 0 when the draft cannot be read. */
  version: number;
  valid: boolean;
};

export function loadDraft(store: Pick<DraftStore, 'readJson'>, slug: string): Draft {
  const raw = store.readJson(slug, 'draft.json');
  if (raw === undefined) throw new KitvasError('DRAFT_NOT_FOUND', { slug });
  return parseDraft(raw, slug);
}

/** Writes draft.json whole: another process reads the old text or the new one, never half of one. */
export function saveDraft(store: DraftStore, slug: string, draft: Draft): void {
  store.replaceAll(slug, [{ relPath: 'draft.json', text: serializeJson(draft) }]);
}

/** Throws `FILE_UNREADABLE` when a file of the draft is there and does not read by `schema`. */
export function requireSideFile(
  store: DraftStore,
  slug: string,
  relPath: string,
  schema: Zod.ZodType,
): void {
  requireReadable(join(store.dir(slug), relPath), store.readText(slug, relPath), schema);
}

/** Writes such a file whole, and never over one that does not read (`FILE_UNREADABLE`). */
export function writeSideFile(
  store: DraftStore,
  slug: string,
  relPath: string,
  schema: Zod.ZodType,
  text: string,
): void {
  requireSideFile(store, slug, relPath, schema);
  store.replaceAll(slug, [{ relPath, text }]);
}

/** Every draft of the store, read once each; `draft` is `null` for one that cannot be read. */
export function readDrafts(store: DraftStore): { slug: string; draft: Draft | null }[] {
  return store.list().map((slug) => {
    try {
      return { slug, draft: loadDraft(store, slug) };
    } catch (error) {
      if (!(error instanceof KitvasError)) throw error;
      return { slug, draft: null };
    }
  });
}

/** Every draft of the store. A draft that cannot be read is listed as not valid. */
export function listDrafts(store: DraftStore): DraftListItem[] {
  return readDrafts(store).map(({ slug, draft }) =>
    draft === null
      ? { slug, title: null, kit: null, kind: null, version: 0, valid: false }
      : {
          slug,
          title: draft.title,
          kit: draft.kit.id,
          kind: draft.kind,
          version: latestVersion(draft),
          valid: true,
        },
  );
}
