// While a message is at work in Edit the editor holds still: nobody edits what the AI tool is
// changing. The parts that edit are inert (they take no press and no focus; the skin makes them
// fainter), `main[data-held]` says it to what listens on the canvas, and every card is told, so its
// page takes no press either. What reads the draft goes on: scroll, zoom and pan, Preview, the Chat
// tab and Stop. Nothing is taken off the page and the selection stays, so the end of the hold needs
// no new pick.

import type { EditorContext } from '../../context.ts';
import type { EditorState } from '../../store.ts';
import { messageAtWork, type Work } from './at-work.ts';

/** Everything that rests while the editor is held. */
const RESTS = [
  // The rail and the left panel, with every pane in it.
  '.rail-nav',
  'aside[data-side="left"]',
  // The right panel's panes that edit; its tabs and the Chat pane go on.
  '[data-pane="properties"]',
  '[data-pane="changes"]',
  '[data-pane="checks"]',
  '[data-edit="conflict"]',
  // The pills over the canvas, and the handle that sets the width.
  '[data-lens-pill]',
  '[data-shell="dock"]',
  '[data-canvas="handle"]',
  // Undo and redo, Save version and "Undo save".
  '.bar-group.bar-in-edit',
  '[data-edit-save]',
  '[data-edit-unsave]',
  // The board's things, and the handles between them.
  '.stage-board[data-board]',
  '[data-board-guides]',
].join(', ');

const OPEN_MENUS = 'details[data-pill-menu][open], details.bar-menu[open]';

/** Preview is never held: it edits nothing. */
export const isHeld = (state: Work & Pick<EditorState, 'on'>): boolean =>
  state.on && messageAtWork(state) !== null;

export function mountHold({ main, store, bridge }: EditorContext): void {
  let held = false;
  function follow(): void {
    const now = isHeld(store.get());
    if (now === held) return;
    held = now;
    main.toggleAttribute('data-held', held);
    for (const part of main.querySelectorAll<HTMLElement>(RESTS)) part.inert = held;
    bridge.send({ type: 'held', on: held });
    if (!held) return;
    for (const menu of main.querySelectorAll<HTMLDetailsElement>(OPEN_MENUS)) menu.open = false;
    if (store.get().menu !== null) store.set({ menu: null });
  }
  store.subscribe(follow);
}
