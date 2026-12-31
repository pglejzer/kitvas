// Use case: start the next version of a draft from the latest one.

import { KitvasError } from '../../shared/index.ts';
import { latestVersion } from '../domain/draft.ts';
import { versionFolder } from '../domain/names.ts';
import type { DraftStore } from '../ports/draft-store.ts';
import { writeSketches } from './create-draft.ts';
import { loadDraft, saveDraft } from './load-draft.ts';

/**
 * What a new version starts with. `build/` is never copied; the reasons (`why/`) and the board
 * (`board/`, where the things lie) go along. A picked craft draft has no board.
 */
const COPIED = ['md', 'src', 'why', 'board'];

/** A picked craft draft carries on with the picked sketch only: these `src/` parts, then the sketch. */
const COPIED_WITHOUT_SKETCHES = ['src/json', 'src/scss', 'src/img', 'src/tsx/sections'];
const TSX_ENTRY = 'src/tsx/index.tsx';

/**
 * Of two processes that start the same version at once, one gets it and the other `VERSION_TAKEN`:
 * the next number would be a copy of a version the first has not finished.
 *
 * `newRound` starts a picked craft draft over: three new sketches, and the pick is cleared.
 */
export function addVersion(
  store: DraftStore,
  slug: string,
  now: Date,
  newRound = false,
): { slug: string; version: number } {
  const draft = loadDraft(store, slug);
  const from = latestVersion(draft);
  const version = from + 1;
  const source = versionFolder(from);
  const craft = draft.craft;
  const placed = store.placeDir(slug, versionFolder(version), (target) => {
    if (craft?.picked) {
      store.copyDir(slug, `${source}/md`, `${target}/md`);
      for (const folder of COPIED_WITHOUT_SKETCHES) {
        store.copyDir(slug, `${source}/${folder}`, `${target}/${folder}`);
      }
      if (newRound) {
        writeSketches(store, slug, target, craft);
        return;
      }
      store.copyDir(slug, `${source}/why`, `${target}/why`);
      for (const file of [TSX_ENTRY, `src/tsx/sketches/${craft.picked}.tsx`]) {
        const text = store.readText(slug, `${source}/${file}`);
        if (text !== undefined) store.writeText(slug, `${target}/${file}`, text);
      }
    } else {
      for (const folder of COPIED) {
        store.copyDir(slug, `${source}/${folder}`, `${target}/${folder}`);
      }
    }
  });
  if (!placed) throw new KitvasError('VERSION_TAKEN', { slug, version });
  // The folder first, then draft.json: a process that dies between them leaves the draft whole at the
  // version before, never a draft.json that names a version with no files. Read again: another
  // process may have written it during the copy.
  const latest = loadDraft(store, slug);
  const versions = [...latest.versions, { number: version, createdAt: now.toISOString() }];
  // The cleared pick goes with the version that holds the three sketches, in one write.
  const cleared = newRound && latest.craft ? { craft: { ...latest.craft, picked: null } } : {};
  saveDraft(store, slug, { ...latest, ...cleared, versions });
  return { slug, version };
}
