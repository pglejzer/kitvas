// The Sections tab of the Insert pane: one group per draft that folds, in the order the palette
// lists the drafts, with the draft's title and the number of its sections on its line. Drawing only;
// `palette.ts` makes and wires the tiles.

import { icon } from '../../ui/icon.ts';
import { listOf } from './group-view.ts';
import { groupByCategory } from './groups.ts';
import type { PaletteSection } from './rules.ts';

/**
 * The groups of `sections`. The first is open and the others folded, until the person folds or opens
 * one: `opened` keeps that by draft. A search opens every group and changes nothing in `opened`.
 */
export function sectionGroups(
  sections: readonly PaletteSection[],
  opened: Map<string, boolean>,
  searching: boolean,
  tile: (section: PaletteSection) => HTMLLIElement,
): HTMLDetailsElement[] {
  const drafts = groupByCategory(
    sections.map((section) => ({ ...section, category: section.slug })),
    '',
  );
  return drafts.map(({ category: slug, items }, index) => {
    const group = document.createElement('details');
    group.className = 'insert-group';
    group.open = searching || (opened.get(slug) ?? index === 0);
    if (!searching) group.addEventListener('toggle', () => opened.set(slug, group.open));
    const line = document.createElement('summary');
    const title = document.createElement('span');
    title.className = 'k-clip';
    title.textContent = items[0]?.title ?? slug;
    title.title = title.textContent;
    const count = document.createElement('span');
    count.className = 'k-count';
    count.textContent = String(items.length);
    line.append(title, count, icon('chevron-down'));
    group.append(line, listOf('insert-tiles insert-sections', items.map(tile)));
    return group;
  });
}
