// The "Board" group of the Layers pane (plan 30, task 3): after the sections, one row a thing,
// named as the thing is, and a click selects the thing's root. Markup by `createElement` and
// `textContent` only. The rows are pure (`boardRows`), the group's markup is the one function.

import type { Structure } from '../../../../src/studio/api/edit/structure-schemas.ts';
import { thingRoot } from './board-ops.ts';

export type BoardRow = { id: string; name: string; selected: boolean };

/**
 * One row a thing, in the order of the board, picked by the root the structure names: a thing
 * with no root to pick has no row. The search keeps the names that hold its words.
 */
export function boardRows(
  names: readonly string[],
  selection: readonly string[],
  structure: Structure | null,
  query = '',
): BoardRow[] {
  const words = query.trim().toLowerCase();
  return names
    .filter((name) => words === '' || name.toLowerCase().includes(words))
    .flatMap((name) => {
      const id = thingRoot(structure, name);
      return id === null ? [] : [{ id, name, selected: selection.includes(id) }];
    });
}

export type BoardGroupEnv = {
  label: string;
  select(id: string): void;
  hover(id: string | null): void;
};

/** The group's `li` with its rows; `null` when there is nothing to list. */
export function boardGroup(rows: readonly BoardRow[], env: BoardGroupEnv): HTMLLIElement | null {
  if (rows.length === 0) return null;
  const group = document.createElement('li');
  group.className = 'layers-board';
  group.setAttribute('role', 'presentation');
  const head = document.createElement('div');
  head.className = 'layers-board-head k-meta';
  head.textContent = env.label;
  const list = document.createElement('ul');
  list.setAttribute('role', 'group');
  list.setAttribute('aria-label', env.label);
  for (const row of rows) {
    const li = document.createElement('li');
    li.setAttribute('role', 'treeitem');
    li.setAttribute('aria-level', '1');
    li.setAttribute('aria-selected', String(row.selected));
    const line = document.createElement('div');
    line.className = 'layers-line';
    line.style.setProperty('--layers-depth', '0');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'layers-row';
    button.dataset.layer = row.id;
    const name = document.createElement('span');
    name.className = 'layers-name k-clip';
    name.textContent = row.name;
    button.append(name);
    button.addEventListener('click', () => env.select(row.id));
    button.addEventListener('mouseenter', () => env.hover(row.id));
    button.addEventListener('mouseleave', () => env.hover(null));
    line.append(button);
    li.append(line);
    list.append(li);
  }
  group.append(head, list);
  return group;
}
