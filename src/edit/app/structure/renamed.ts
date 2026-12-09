// What an edit's renames reach beyond its TSX (ADR 0052): the version's rename log, and the homes of
// the board's things (plan 31). A home names the sibling a carried element stood beside, and that
// sibling's id changes when an element before it leaves its parent, so the request rewrites the
// board in its own write: Put back goes by the id the sibling has now, and the inverse, made
// after, undoes it with the rest. The carry's request also writes into the home where the element
// stood as the removal read it, and the names the kit import held there (`keepHome`), and for a
// detached copy the original and its literals and for an element standing in its ancestors the
// held one (`keepOnThing`), in the same write.

import {
  appendRenames,
  boardText,
  type DraftStore,
  parseBoard,
  rehome,
  renameHomes,
} from '../../../drafts/index.ts';
import { BOARD_FILE, importedOf, type Thing } from '../../../shared/index.ts';
import type { Stood } from '../../domain/structure/apply-structure.ts';
import { commit, same, stateOf, type Work } from '../request-state.ts';
import { thingOfFile } from './section-files.ts';

type Home = NonNullable<Thing['home']>;

/**
 * The things of the board as the request writes it, for the answer: the editor takes the homes,
 * gaps and renamed anchors the server wrote instead of working them out again. `undefined` when
 * the request leaves the board alone; none when it removes the file.
 */
export function writtenThings(
  changed: readonly (readonly [string, { text: string | null }])[],
): Thing[] | undefined {
  const board = changed.find(([file]) => file === BOARD_FILE)?.[1];
  if (board === undefined) return undefined;
  return board.text === null ? [] : parseBoard(board.text).things;
}

/** Renames the homes on the request's board by `renames` (old id to new), and answers `renames`. */
export function followHomes(work: Work, renames: Record<string, string>): Record<string, string> {
  if (Object.keys(renames).length === 0) return renames;
  const state = stateOf(work, BOARD_FILE);
  const renamed = state.text === null ? null : renameHomes(parseBoard(state.text), renames);
  if (renamed !== null) state.text = boardText(renamed);
  return renames;
}

/**
 * A home as the removal read where its element stood (plan 31). The editor sees elements only, so
 * in a parent that holds text or `{…}` too, a place `first` or `last` of the parent is the one the
 * removal read (`Stood.edge`), and between two of its parts no op can name the place, so there is
 * no home (`null`). The whitespace the cut took is its `gap`; `imported`: the names the kit
 * import held there when the move took one out, left out when a home cannot hold them.
 */
function homeAfterCut(home: Home, { edge, gap }: Stood, names: string[] | undefined): Home | null {
  const onEdge = home.place === 'first' || home.place === 'last';
  const place = onEdge && edge !== undefined ? edge : home.place;
  if (place === null) return null;
  const imported = importedOf(names);
  return {
    ...home,
    place,
    ...(gap === undefined ? {} : { gap }),
    ...(imported === undefined ? {} : { imported }),
  };
}

/**
 * The element of a move went into the thing whose file is `file`: when this request made that
 * thing (its file was not there before), its home becomes `homeAfterCut`, in the request's board.
 */
export function keepHome(
  work: Work,
  index: number,
  file: string,
  stood: Stood,
  imported: string[] | undefined,
): void {
  const name = thingOfFile(file);
  if (name === null || stateOf(work, file).read !== null) return;
  const state = stateOf(work, BOARD_FILE);
  const board = state.text === null ? null : parseBoard(state.text);
  const home = board?.things.find((thing) => thing.name === name)?.home;
  if (board === null || home === undefined) return;
  const kept = rehome(board, name, homeAfterCut(home, stood, imported));
  if (kept !== null) commit(work, BOARD_FILE, index, boardText(kept), same);
}

/**
 * An element went into the thing whose file is `file`: when this request made that thing, the
 * board remembers for Put back what `marks` say: the original of a detached copy and the literals
 * it holds (`Thing.origin`), the element it holds in its ancestors (`Thing.held`).
 */
export function keepOnThing(
  work: Work,
  index: number,
  file: string,
  marks: Pick<Thing, 'origin' | 'held'>,
): void {
  const name = thingOfFile(file);
  if (name === null || stateOf(work, file).read !== null) return;
  const state = stateOf(work, BOARD_FILE);
  if (state.text === null) return;
  const board = parseBoard(state.text);
  const things = board.things.map((thing) =>
    thing.name === name ? { ...thing, ...marks } : thing,
  );
  commit(work, BOARD_FILE, index, boardText({ ...board, things }), same);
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
