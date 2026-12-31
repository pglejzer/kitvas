// Every rule of the ui, ux and a11y checks, for the browser checks to run.

import { A11Y_RULES } from './a11y.ts';
import { A11Y_STATE_RULES } from './a11y-states.ts';
import type { StatesRule, VisitRule } from './types.ts';
import { UI_EDGES_RULES } from './ui-edges.ts';
import { UI_FONT_RULES } from './ui-fonts.ts';
import { UI_LAYOUT_RULES } from './ui-layout.ts';
import { UI_LOOK_RULES } from './ui-look.ts';
import { UI_NARROW_RULES } from './ui-narrow.ts';
import { UI_TABLES_RULES } from './ui-tables.ts';
import { UI_TYPE_RULES } from './ui-type.ts';
import { UI_WIDE_RULES } from './ui-wide.ts';
import { UX_FLOW_RULES, UX_FLOW_STATE_RULES } from './ux-flow.ts';
import { UX_FORMS_RULES, UX_FORMS_STATE_RULES } from './ux-forms.ts';
import { UX_USES_RULES } from './ux-uses.ts';

export * from './colour.ts';
export * from './craft.ts';
export { DEEP_RULES } from './deep.ts';
export * from './types.ts';

export const VISIT_RULES: readonly VisitRule[] = [
  ...A11Y_RULES,
  ...A11Y_STATE_RULES,
  ...UI_TYPE_RULES,
  ...UI_LAYOUT_RULES,
  ...UI_WIDE_RULES,
  ...UI_NARROW_RULES,
  ...UI_EDGES_RULES,
  ...UI_FONT_RULES,
  ...UI_TABLES_RULES,
  ...UI_LOOK_RULES,
  ...UX_FORMS_RULES,
  ...UX_FLOW_RULES,
  ...UX_USES_RULES,
];

export const STATE_RULES: readonly StatesRule[] = [...UX_FORMS_STATE_RULES, ...UX_FLOW_STATE_RULES];

/** The rules every width visit runs: 600, 768, 1024 and 1920 in every check, and the deep widths 1440 and 2560. */
export const DEEP_WIDTH_RULE_IDS: readonly string[] = [
  'ui/page-overflow',
  'ui/clipped-text',
  'ui/line-length',
  'ui/card-sizes',
  'ui/upscaled-image',
  'ui/stretched-field',
  'ui/wrapped-action',
  'ui/narrow-column',
  'ui/section-edges',
  'ui/frame-on-edge',
  'ui/sticky-gap',
  'ui/browser-scrollbar',
  'ui/broken-word',
  'ui/squeezed-column',
];
