// Use cases around the board file (plan 30): reading it in one place and checking it against the
// files of the things. The build, the layout and the editor all read the board here.

import { BOARD_FILE, type Board, type Issue, KitvasError } from '../../../shared/index.ts';
import { readBoard, thingFiles } from '../../domain/board.ts';
import type { DraftStore } from '../../ports/draft-store.ts';

/**
 * The board of one version folder (`v<N>`). Empty for a missing file and for one that does not
 * read: the layout, the render and the editor read it here, and only here.
 */
export function readVersionBoard(store: DraftStore, slug: string, base: string): Board {
  try {
    return readBoard(store.readJson(slug, `${base}/${BOARD_FILE}`));
  } catch (error) {
    if (error instanceof KitvasError) return readBoard(undefined);
    throw error;
  }
}

const hasFiles = (store: DraftStore, slug: string, base: string, name: string): boolean => {
  const { tsx, scss } = thingFiles(name);
  return store.exists(slug, `${base}/${tsx}`) && store.exists(slug, `${base}/${scss}`);
};

/** The things of the board that have both files, in the board file's order: the ones the entry draws. */
export function drawnThings(store: DraftStore, slug: string, base: string): string[] {
  return readVersionBoard(store, slug, base)
    .things.filter((thing) => hasFiles(store, slug, base, thing.name))
    .map((thing) => thing.name);
}

/** A thing the board names whose files are not both there: an issue with its name, nothing more. */
export function boardIssues(store: DraftStore, slug: string, base: string): Issue[] {
  return readVersionBoard(store, slug, base)
    .things.filter((thing) => !hasFiles(store, slug, base, thing.name))
    .map((thing) => ({
      path: `board.${thing.name}`,
      key: 'draftIssue.boardThingMissing',
      params: { name: thing.name },
    }));
}
