// Guideline entries: what the uses of a page found (the press, forms and views passes).

import type { Guideline } from './types.ts';

export const UX_PRESS_STOPPED = {
  id: 'ux/press-stopped',
  check: 'ux',
  chapter: 'actions',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  thresholds: {},
  sources: [],
  screens: null,
  key: 'uxPressStopped',
} as const satisfies Guideline;

export const UI_COVERED_POPUP = {
  id: 'ui/covered-popup',
  check: 'ui',
  chapter: 'layout',
  mode: 'auto',
  severity: 'fix',
  basis: 'heuristic',
  thresholds: {},
  sources: [],
  screens: null,
  key: 'uiCoveredPopup',
} as const satisfies Guideline;

export const UI_OVERLAP_AFTER_USE = {
  id: 'ui/overlap-after-use',
  check: 'ui',
  chapter: 'layout',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  thresholds: {},
  sources: [],
  screens: null,
  key: 'uiOverlapAfterUse',
} as const satisfies Guideline;

export const UX_FORM_REFUSED = {
  id: 'ux/form-refused',
  check: 'ux',
  chapter: 'forms',
  mode: 'auto',
  severity: 'fix',
  basis: 'heuristic',
  thresholds: {},
  sources: [],
  screens: null,
  key: 'uxFormRefused',
} as const satisfies Guideline;

export const UX_USES_GUIDELINES: readonly Guideline[] = [
  UX_PRESS_STOPPED,
  UI_COVERED_POPUP,
  UI_OVERLAP_AFTER_USE,
  UX_FORM_REFUSED,
];
