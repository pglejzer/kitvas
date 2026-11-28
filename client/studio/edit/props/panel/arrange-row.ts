// The properties panel's row for several things on the board (plan 31, task 5): align, distribute
// and Tidy up. Shown in the head when two or more selected elements are all things' roots; each
// button calls `arrange` of the board's editing. Texts only through `textContent`.

import type { ArrangeHow } from '../../board/board-ops.ts';
import { text } from '../../texts.ts';
import { el } from '../controls/controls.ts';

/** The buttons of the row, in order. */
export const HOWS: readonly ArrangeHow[] = [
  'left',
  'centre',
  'right',
  'top',
  'middle',
  'bottom',
  'across',
  'down',
  'tidy',
];

export function arrangeRowView(count: number, arrange: (how: ArrangeHow) => void): HTMLElement {
  const row = el('div', 'props-arrange');
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', text('board.arrange.label', { count }));
  const title = el('p', 'props-arrange-title', text('board.arrange.label', { count }));
  const acts = el('div', 'props-arrange-acts');
  for (const how of HOWS) {
    const button = el('button', 'k-btn k-btn-sm', text(`board.arrange.${how}`));
    button.type = 'button';
    button.dataset.arrange = how;
    button.addEventListener('click', () => arrange(how));
    acts.append(button);
  }
  row.append(title, acts);
  return row;
}
