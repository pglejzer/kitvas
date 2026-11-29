// The board's view as the editor reaches it. The draft page mounts the board (Edit only; none while
// comparing, for a rework's original or a craft draft) and hands it over once with `provideBoard`;
// until then, and on a page with no board, `boardView()` is `null` and the editor draws page cards only.

import type { BoardView } from '../../board/board.ts';

let view: BoardView | null = null;

export function provideBoard(next: BoardView | null): void {
  view = next;
}

export const boardView = (): BoardView | null => view;
