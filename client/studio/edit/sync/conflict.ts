// The conflict choice: keep mine or keep theirs (plan 13, task H). The panel's own div above the
// panes is shown while `store.conflict` is set, and rises in (plan 18). The "Ask Claude" note of
// a refused edit (`history/ask.ts`) lives beside it.

import type { EditorContext } from '../context.ts';
import type { Conflict } from '../store.ts';
import { text } from '../texts.ts';

function button(
  label: string,
  action: string,
  primary: boolean,
  onClick: () => void,
): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = primary ? 'k-btn k-btn-line' : 'k-btn';
  element.textContent = label;
  element.dataset.conflictAction = action;
  element.addEventListener('click', onClick);
  return element;
}

/**
 * What the banner says and whether it offers "Keep mine": only where the request can write over
 * the file. A place that is gone cannot be written; an undo's or a redo's hunks (`patch`) over a
 * file someone changed since cannot be forced either, so the step is said to be out of reach.
 */
export function conflictChoice(conflict: Conflict): {
  note: 'conflict.changed' | 'conflict.gone' | 'conflict.stale';
  mine: boolean;
} {
  const { reason, index } = conflict.outcome;
  if (reason === 'gone') return { note: 'conflict.gone', mine: false };
  if (conflict.gesture.ops[index]?.op === 'patch') return { note: 'conflict.stale', mine: false };
  return { note: 'conflict.changed', mine: true };
}

export function mountConflict(ctx: EditorContext): void {
  const host = ctx.panel.querySelector<HTMLElement>('[data-edit="conflict"]');
  if (!host) return;
  host.classList.add('conflict-note', 'k-rise');
  const body = document.createElement('div');
  body.className = 'conflict-body';
  body.dataset.conflictBody = '';
  host.append(body);

  let shown: Conflict | null = null;
  const render = (): void => {
    const { conflict, busy } = ctx.store.get();
    host.hidden = conflict === null;
    if (conflict === shown) {
      for (const item of body.querySelectorAll('button')) item.disabled = busy;
      return;
    }
    shown = conflict;
    body.replaceChildren();
    if (!conflict) return;
    const { file } = conflict.outcome;
    const { note: said, mine } = conflictChoice(conflict);
    const title = document.createElement('strong');
    title.className = 'conflict-title';
    title.textContent = text('conflict.title');
    const note = document.createElement('p');
    note.className = 'conflict-text';
    note.textContent = text(said, { file });
    const choices = document.createElement('div');
    choices.className = 'conflict-actions';
    if (mine) {
      choices.append(
        button(text('conflict.keepMine'), 'mine', true, () => void ctx.history.keepMine()),
      );
    }
    choices.append(
      button(text('conflict.keepTheirs'), 'theirs', !mine, () => ctx.history.keepTheirs()),
    );
    body.append(title, note, choices);
    for (const item of choices.querySelectorAll('button')) item.disabled = busy;
  };

  ctx.store.subscribe(render);
  render();
}
