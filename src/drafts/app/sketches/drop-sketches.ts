// Use case: take the quick sketches out of a draft whose page is built, into the trash (ADR 0064),
// as a deleted draft of their own that `restoreDraft` brings back.

import { KitvasError } from '../../../shared/index.ts';
import { type Draft, latestVersion, serializeJson } from '../../domain/draft.ts';
import { versionFolder } from '../../domain/names.ts';
import type { DraftStore } from '../../ports/draft-store.ts';
import { loadDraft, saveDraft } from '../load-draft.ts';
import { sketchesFile } from '../options.ts';
import { type DeletedDraft, nameDeleted, writeDeletedFile } from '../trash.ts';
import { isBuilt } from '../version-info.ts';

const SUFFIX = '-sketches';
/** The longest slug (`SLUG`). */
const MAX_SLUG = 63;

/**
 * Moves every version below the latest that holds sketches into one deleted draft called `title`.
 * SKETCHES_IN_USE while the latest version is not a built page of its own, SKETCHES_NOT_FOUND when
 * there are none, DRAFT_LOCKED when another program holds a folder, with the draft as it was.
 */
export function dropSketches(
  store: DraftStore,
  slug: string,
  title: string,
  now: Date,
): DeletedDraft {
  const draft = loadDraft(store, slug);
  const latest = latestVersion(draft);
  const hasSketches = (number: number): boolean => store.exists(slug, sketchesFile(number));
  if (hasSketches(latest) || !isBuilt(store, slug, latest)) {
    throw new KitvasError('SKETCHES_IN_USE', { slug, version: latest });
  }
  // By the folders, not by draft.json: a run that died before its move left one it does not name.
  const versions: Draft['versions'] = [];
  for (let number = 1; number < latest; number += 1) {
    if (!hasSketches(number)) continue;
    const named = draft.versions.find((version) => version.number === number);
    versions.push(named ?? { number, createdAt: draft.createdAt });
  }
  if (versions.length === 0) throw new KitvasError('SKETCHES_NOT_FOUND', { slug });

  const own = `${slug.slice(0, MAX_SLUG - SUFFIX.length)}${SUFFIX}`;
  const deleted = nameDeleted(store, own, title, now);
  const { kit, createdAt } = draft;
  const sketches: Draft = {
    schemaVersion: 1,
    slug: own,
    title,
    kind: 'screen',
    kit,
    createdAt,
    versions,
  };
  // The trash's own files first, then the draft's draft.json, then the folders. A process that dies
  // on the way leaves the draft whole at its page, and each folder of sketches either in the trash
  // under a draft.json that names it or still in the draft, where the next run finds it. Moved
  // first, a folder could be gone from a draft that still names it.
  try {
    store.trash.writeText(deleted.entry, 'draft.json', serializeJson(sketches));
    writeDeletedFile(store, deleted);
    // Read again: another process may have added a version.
    const live = loadDraft(store, slug);
    const kept = live.versions.filter((version) => !hasNumber(versions, version.number));
    saveDraft(store, slug, { ...live, versions: kept });
    store.trash.putVersions(
      slug,
      versions.map((version) => version.number),
      deleted.entry,
    );
  } catch (error) {
    putBack(store, slug, versions, deleted.entry);
    throw error;
  }
  return deleted;
}

const hasNumber = (versions: Draft['versions'], number: number): boolean =>
  versions.some((version) => version.number === number);

/** The draft names again every version whose folder it has; the entry goes only when it holds none. */
function putBack(
  store: DraftStore,
  slug: string,
  versions: Draft['versions'],
  entry: string,
): void {
  const live = loadDraft(store, slug);
  const back = versions.filter(
    ({ number }) => store.exists(slug, versionFolder(number)) && !hasNumber(live.versions, number),
  );
  if (back.length > 0) {
    const all = [...live.versions, ...back].sort((a, b) => a.number - b.number);
    saveDraft(store, slug, { ...live, versions: all });
  }
  const inTrash = versions.some(
    ({ number }) => store.trash.readText(entry, sketchesFile(number)) !== undefined,
  );
  if (!inTrash) store.trash.remove(entry);
}
