// What an edit's renames reach beyond its TSX (ADR 0052): the version's rename log, and the homes of
// the board's things (plan 31). A home names the sibling a carried element stood beside, and that
// sibling's id changes when an element before it leaves its parent, so the request rewrites the
// board in its own write: Put back goes by the id the sibling has now, and the inverse, made
// after, undoes it with the rest.

import {
  appendRenames,
  boardText,
  type DraftStore,
  parseBoard,
  renameHomes,
} from '../../../drafts/index.ts';
import { BOARD_FILE } from '../../../shared/index.ts';
import { stateOf, type Work } from '../request-state.ts';

/** Renames the homes on the request's board by `renames` (old id to new), and answers `renames`. */
export function followHomes(work: Work, renames: Record<string, string>): Record<string, string> {
  if (Object.keys(renames).length === 0) return renames;
  const state = stateOf(work, BOARD_FILE);
  const renamed = state.text === null ? null : renameHomes(parseBoard(state.text), renames);
  if (renamed !== null) state.text = boardText(renamed);
  return renames;
}

/**
 * The request's renames and created ids go into the version's log (decision 7), which reset and
 * the timeline read. The files are written by then, so the answer must still reach the editor,
 * which undoes by the inverse: a failed append only leaves the log a step short.
 */
export function logRenames(
  deps: { drafts: DraftStore; now(): Date },
  at: { slug: string; version: number },
  made: { renames: Record<string, string>; created: string[] },
): void {
  const { renames, created } = made;
  if (Object.keys(renames).length === 0 && created.length === 0) return;
  try {
    appendRenames(deps.drafts, at.slug, at.version, {
      at: deps.now().toISOString(),
      renames,
      created,
    });
  } catch {
    // Nothing to undo: the log is not part of the draft's sources.
  }
}
