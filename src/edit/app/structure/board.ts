// The editor's board ops (plan 30, C6): add a thing, place it, remove it. A thing is a TSX and an
// SCSS file of the version under `board/` names, and its place is a line of `board/things.json`.
// Like the section ops, nothing is written here: the new texts go back to the request, which
// checks and writes them all or none and makes the inverse from them.

import {
  addThing,
  boardText,
  type DraftStore,
  latestVersion,
  loadDraft,
  parseBoard,
  parseLayout,
  pascalCase,
  placeThing,
  removeThing,
  thingFiles,
  thingScss,
  thingTsx,
  unmarkThing,
} from '../../../drafts/index.ts';
import { BOARD_FILE, type Board, KitvasError, thingHome } from '../../../shared/index.ts';
import type { EditOp } from '../../domain/ops.ts';
import type { CurrentText, SectionResult } from './sections.ts';

export type BoardOp = Extract<
  EditOp,
  { op: 'addThing' | 'placeThing' | 'removeThing' | 'unmarkThing' }
>;
type OpOf<K extends BoardOp['op']> = Extract<BoardOp, { op: K }>;

export type BoardDeps = { drafts: DraftStore };

const LAYOUT = 'md/layout.md';

/**
 * Applies a board op to the latest version's texts. A version that is not the latest throws
 * `EDIT_STALE_VERSION`, as `applyEdits` does; anything the op cannot do is a refusal.
 */
export function applyBoardOp(
  deps: BoardDeps,
  slug: string,
  version: number,
  op: BoardOp,
  texts: CurrentText,
): SectionResult {
  const draft = loadDraft(deps.drafts, slug);
  const latest = latestVersion(draft);
  if (version !== latest) throw new KitvasError('EDIT_STALE_VERSION', { slug, version, latest });
  // A craft draft has no board.
  if (draft.kind === 'craft') return { refused: 'invalid' };
  const board = parseBoard(texts(BOARD_FILE));
  if (op.op === 'addThing') return add(board, op, texts);
  if (op.op === 'placeThing') return place(board, op);
  if (op.op === 'unmarkThing') return unmark(board, op);
  return remove(board, op, texts);
}

function unmark(board: Board, { name }: OpOf<'unmarkThing'>): SectionResult {
  const there = board.things.find((thing) => thing.name === name);
  const unmarked = unmarkThing(board, name);
  if (there === undefined || unmarked === null) return { refused: 'not-found' };
  if (there.variant === undefined) return { files: [] };
  return { files: [{ file: BOARD_FILE, text: boardText(unmarked) }] };
}

function add(board: Board, op: OpOf<'addThing'>, texts: CurrentText): SectionResult {
  const { name, x, y, box, card, home, variant, fit } = op;
  const { tsx, scss } = thingFiles(name);
  // A section with the same component name would import the name twice.
  const layout = texts(LAYOUT);
  const sections = layout === undefined ? [] : parseLayout(layout).sections;
  if (sections.some((section) => pascalCase(section.id) === name)) return { refused: 'invalid' };
  if (texts(tsx) !== undefined || texts(scss) !== undefined) return { refused: 'invalid' };
  const added = addThing(board, {
    name,
    x,
    y,
    box,
    card,
    ...(home === undefined ? {} : { home: thingHome(home) }),
    ...(variant === undefined ? {} : { variant }),
    ...(fit === undefined ? {} : { fit }),
  });
  if (typeof added === 'string') return { refused: added };
  return {
    files: [
      { file: BOARD_FILE, text: boardText(added) },
      { file: tsx, text: thingTsx(name) },
      { file: scss, text: thingScss(name) },
    ],
  };
}

function place(board: Board, { name, x, y }: OpOf<'placeThing'>): SectionResult {
  const there = board.things.find((thing) => thing.name === name);
  const placed = placeThing(board, name, x, y);
  if (there === undefined || placed === null) return { refused: 'not-found' };
  // The same place changes nothing.
  if (there.x === x && there.y === y) return { files: [] };
  return { files: [{ file: BOARD_FILE, text: boardText(placed) }] };
}

function remove(board: Board, { name }: OpOf<'removeThing'>, texts: CurrentText): SectionResult {
  const removed = removeThing(board, name);
  if (removed === null) return { refused: 'not-found' };
  const { tsx, scss } = thingFiles(name);
  const files: { file: string; text: string | null }[] = [
    { file: BOARD_FILE, text: boardText(removed) },
  ];
  for (const file of [tsx, scss]) {
    if (texts(file) !== undefined) files.push({ file, text: null });
  }
  return { files };
}
