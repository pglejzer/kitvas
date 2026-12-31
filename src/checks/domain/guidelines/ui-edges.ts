// Guideline entries: ui-edges (edges the page's parts share: where sections start, where sticky
// bars meet, whether a divider can be seen).

import type { Guideline } from './types.ts';

export const UI_SECTION_EDGES = {
  id: 'ui/section-edges',
  check: 'ui',
  chapter: 'layout',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // At least `minSections` sections with text, each as wide as the widest section less `slack` px
  // (columns side by side are never compared); one is off the edge most share by `minOffset` px.
  thresholds: { minSections: 3, minOffset: 5, slack: 4 },
  sources: [],
  screens: null,
  composition: true,
  key: 'uiSectionEdges',
} as const satisfies Guideline;

export const UI_STICKY_GAP = {
  id: 'ui/sticky-gap',
  check: 'ui',
  chapter: 'chrome',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // A wide bar sits more than `minGap` and at most `maxGap` px under the bottom of the bars above
  // it: a near miss, not a panel pinned far down the window.
  thresholds: { minGap: 1, maxGap: 64 },
  sources: [],
  screens: null,
  key: 'uiStickyGap',
} as const satisfies Guideline;

export const UI_BROWSER_SCROLLBAR = {
  id: 'ui/browser-scrollbar',
  check: 'ui',
  chapter: 'chrome',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // A row at most `maxHeight` px high with `minActions` or more links, buttons or tabs, whose
  // content is more than `tolerance` px wider than it: a taller box is a panel, where a
  // scrollbar is expected.
  thresholds: { maxHeight: 96, minActions: 2, tolerance: 1 },
  sources: [],
  screens: null,
  key: 'uiBrowserScrollbar',
} as const satisfies Guideline;

export const UI_FRAME_ON_EDGE = {
  id: 'ui/frame-on-edge',
  check: 'ui',
  chapter: 'layout',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // The top or bottom of a framed box lies within `maxGap` px of the top or bottom of a ground
  // that reaches across it: they touch. A box that crosses the edge by more is meant.
  thresholds: { maxGap: 8 },
  sources: [],
  screens: null,
  key: 'uiFrameOnEdge',
} as const satisfies Guideline;

export const UI_HOVER_PAST_LINES = {
  id: 'ui/hover-past-lines',
  check: 'ui',
  chapter: 'layout',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // A line lies within `maxGap` px of the top or bottom of the fill under the pointer, and the fill
  // ends more than `slack` px past the line and past its own parent: it sticks out.
  thresholds: { maxGap: 2, slack: 1 },
  sources: [],
  screens: null,
  key: 'uiHoverPastLines',
} as const satisfies Guideline;

export const UI_FAINT_DIVIDER = {
  id: 'ui/faint-divider',
  check: 'ui',
  chapter: 'contrast',
  mode: 'auto',
  severity: 'review',
  basis: 'heuristic',
  // A line 1 px thick (a border on one or two sides, or a rule 1 px high) whose colour on its
  // ground has a contrast ratio under `minContrast`. The line that vanished was 1.03 to 1; the
  // quiet row lines of most systems are 1.24 and pass.
  thresholds: { minContrast: 1.1 },
  sources: [],
  screens: null,
  key: 'uiFaintDivider',
} as const satisfies Guideline;

export const UI_EDGES_GUIDELINES: readonly Guideline[] = [
  UI_SECTION_EDGES,
  UI_STICKY_GAP,
  UI_BROWSER_SCROLLBAR,
  UI_FRAME_ON_EDGE,
  UI_HOVER_PAST_LINES,
  UI_FAINT_DIVIDER,
];
