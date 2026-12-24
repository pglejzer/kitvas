// Use cases: read one draft, read or list all drafts.

import { KitvasError } from '../../shared/index.ts';
import { type Draft, latestVersion, parseDraft } from '../domain/draft.ts';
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
