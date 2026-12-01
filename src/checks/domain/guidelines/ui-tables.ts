// Guideline entries: ui-tables (words and columns a layout cuts too short).

import type { Guideline } from './types.ts';

export const UI_BROKEN_WORD = {
  id: 'ui/broken-word',
  check: 'ui',
  chapter: 'type',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  thresholds: {},
  sources: [],
  screens: null,
  key: 'uiBrokenWord',
} as const satisfies Guideline;

export const UI_SQUEEZED_COLUMN = {
  id: 'ui/squeezed-column',
  check: 'ui',
  chapter: 'layout',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // A column is wide when its width is over `wideFactor` times the width of its longest line
  // (`charWidth` is a character's width in em); another is squeezed when at least half its cells
  // take `minLines` lines or more with fewer than `maxChars` characters on the longest line.
  thresholds: { wideFactor: 3, charWidth: 0.5, minLines: 3, maxChars: 12 },
  sources: [],
  screens: null,
  key: 'uiSqueezedColumn',
} as const satisfies Guideline;

export const UI_TABLES_GUIDELINES: readonly Guideline[] = [UI_BROKEN_WORD, UI_SQUEEZED_COLUMN];
