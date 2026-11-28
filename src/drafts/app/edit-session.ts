// Use cases of the editor's session (spec 4a, decision 2; ADR 0049): the first edit starts the
// next version, later edits go into it, and "Save version" ends it. Anyone who starts a newer
// version ends it too, so a session is open only while its version is the latest.

import { KitvasError } from '../../shared/index.ts';
import { type Draft, latestVersion, serializeJson } from '../domain/draft.ts';
import type { DraftStore } from '../ports/draft-store.ts';
import { loadDraft } from './load-draft.ts';
import { addVersion } from './new-version.ts';

export type EditSession = { version: number; startedAt: string };

/** The version a skill is still writing, while it is the latest; `null` otherwise. */
export function writingVersion(draft: Draft): number | null {
  return draft.writing !== undefined && draft.writing === latestVersion(draft)
    ? draft.writing
    : null;
}

/** A skill is about to write `version` (it was just made for it). */
export function markWriting(store: DraftStore, slug: string, version: number): void {
  const draft = loadDraft(store, slug);
  store.writeText(slug, 'draft.json', serializeJson({ ...draft, writing: version }));
}

/** The skill handed the draft over: no version is being written. A draft with no mark is not rewritten. */
export function handOver(store: DraftStore, slug: string): void {
  const { writing, ...rest } = loadDraft(store, slug);
  if (writing !== undefined) store.writeText(slug, 'draft.json', serializeJson(rest));
}

/** The open session; `null` when there is none or a newer version has ended it. */
export function editSession(draft: Draft): EditSession | null {
  const edit = draft.edit;
  if (edit === undefined || edit.version !== latestVersion(draft)) return null;
  return { version: edit.version, startedAt: edit.startedAt };
}

/**
 * Starts the next version and opens the session in it. Returns the new version's number. While a
 * skill is still writing the latest version, its copy would be unfinished: `DRAFT_WRITING`, unless
 * the person said to edit `anyway`, which takes the mark off.
 */
export function startEditSession(
  store: DraftStore,
  slug: string,
  now: Date,
  anyway = false,
): number {
  const writing = writingVersion(loadDraft(store, slug));
  if (writing !== null && !anyway) {
    throw new KitvasError('DRAFT_WRITING', { slug, version: writing });
  }
  const { version } = addVersion(store, slug, now);
  const { writing: _taken, ...draft } = loadDraft(store, slug);
  const edit = { version, startedAt: now.toISOString() };
  store.writeText(slug, 'draft.json', serializeJson({ ...draft, edit }));
  return version;
}

/**
 * "Undo save": writes `session` back when its version is still the latest and no session is
 * open. Otherwise (a newer version, or another session) it answers `reopened: false` and writes
 * nothing.
 */
export function reopenEditSession(
  store: DraftStore,
  slug: string,
  session: EditSession,
): { version: number; reopened: boolean } {
  const draft = loadDraft(store, slug);
  const version = latestVersion(draft);
  if (session.version !== version || editSession(draft) !== null) {
    return { version, reopened: false };
  }
  const edit = { version: session.version, startedAt: session.startedAt };
  store.writeText(slug, 'draft.json', serializeJson({ ...draft, edit }));
  return { version, reopened: true };
}

/**
 * "Save version": the next edit starts a new version. `ended` says whether a session was open. A
 * session that a newer version already ended is cleared as well; a draft with neither is not
 * rewritten.
 */
export function endEditSession(
  store: DraftStore,
  slug: string,
): { version: number; ended: boolean } {
  const draft = loadDraft(store, slug);
  const ended = editSession(draft) !== null;
  const { edit, ...rest } = draft;
  if (edit !== undefined) store.writeText(slug, 'draft.json', serializeJson(rest));
  return { version: latestVersion(draft), ended };
}
