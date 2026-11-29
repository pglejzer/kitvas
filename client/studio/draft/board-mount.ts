// The board beside the cards on a draft page (plans 30 and 31), where the server wrote one: the
// things, the carry of a drag past a card's edge, and the overlay's port. Apart from `page.ts`,
// which only calls it, so that file keeps to its size.

import { type BoardView, mountBoard } from '../board/board.ts';
import { type Carry, mountCarry } from '../board/carry/carry.ts';
import { createSpare } from '../board/carry/spare.ts';
import { placeOf } from '../board/place.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import { provideOverlay } from '../canvas/overlay.ts';
import { provideTop } from '../edit/ai/lay-out-run.ts';
import { provideBoard } from '../edit/board/board-access.ts';
import { boardEditing, spacingTokens } from '../edit/board/board-edit.ts';
import { thingOfRoot, thingRoot } from '../edit/board/board-ops.ts';
import type { Editor } from '../edit/start.ts';
import type { Frame } from '../frames.ts';
import type { Opening } from './opening.ts';

/**
 * A click on a thing's label picks its root, as a click in the thing's frame picks an element.
 * The root is the one the structure names: with none read there is nothing to pick.
 */
function pickRoot(editor: Editor, frame: Frame, name: string, add: boolean): void {
  const id = thingRoot(editor.store.get().structure, name);
  if (id === null) return;
  editor.receive({ kitvas: 1, channel: frame.channel, type: 'pick', id, add, double: false });
}

/** The things the board's rectangle touched join the selection by their roots (plan 31). */
function pickThings(editor: Editor, names: readonly string[]): void {
  const { selection, copies, structure } = editor.store.get();
  const added = names
    .flatMap((name) => thingRoot(structure, name) ?? [])
    .filter((id) => !selection.includes(id));
  if (added.length > 0) editor.store.set({ selection: [...selection, ...added], copies });
}

/** The board and its carry; `undefined` where the server wrote no board (`mountBoard`). */
export function mountDraftBoard(
  main: HTMLElement,
  lead: Frame,
  list: CardList,
  canvas: Canvas,
  editor: Editor,
  opening: Opening,
): { board: BoardView; carry: Carry } | undefined {
  const board = mountBoard({
    main,
    lead,
    list,
    canvas,
    hold: () => opening.hold(),
    pick: (frame, name, add) => pickRoot(editor, frame, name, add),
    pickMany: (names) => pickThings(editor, names),
    selected: () => {
      const { selection, structure } = editor.store.get();
      return selection.flatMap((id) => thingOfRoot(structure, id) ?? []);
    },
    onSelect: (listener) => {
      editor.store.subscribe((state, previous) => {
        // A root is read from the structure: a selection made before its read counts after it.
        if (state.selection !== previous.selection || state.structure !== previous.structure) {
          listener();
        }
      });
    },
    tokens: () => spacingTokens(editor.store.get().edit?.tokens ?? []),
  });
  if (!board) return undefined;
  provideBoard(board);
  provideOverlay(main, canvas, list);
  // Claude's variants are laid out in a row from the element's top, as a place on the board.
  provideTop(async (id) => {
    const box = await canvas.locate(list.edit(), id);
    const world = main.querySelector<HTMLElement>('[data-canvas="world"]');
    if (box === null || world === null) return null;
    const lead = board.lead.element.getBoundingClientRect().top - world.getBoundingClientRect().top;
    return placeOf(0, box.y - lead / canvas.zoom()).y;
  });
  // Plan 31: a drag carried past a card's edge goes onto the board or into another card.
  const carry = mountCarry({
    ctx: editor.ctx,
    view: board,
    canvas,
    spare: createSpare(main, board.lead),
    editing: boardEditing(editor.ctx),
  });
  return { board, carry };
}
