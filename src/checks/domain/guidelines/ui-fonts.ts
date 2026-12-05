// Guideline entries: ui-fonts (the fonts a page's text asks for and cannot draw).

import type { Guideline } from './types.ts';

export const UI_FONT_MISSING = {
  id: 'ui/font-missing',
  check: 'ui',
  chapter: 'type',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // The first family of a text's computed font is neither loaded by the page nor installed on the
  // machine, so the browser draws a fallback in its place. No number: a family draws or it does not.
  thresholds: {},
  sources: [],
  screens: null,
  key: 'uiFontMissing',
} as const satisfies Guideline;

export const UI_FONT_GUIDELINES: readonly Guideline[] = [UI_FONT_MISSING];
