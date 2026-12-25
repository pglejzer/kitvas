// Rules: ui-fonts. A font the page's text asks for first and cannot draw (`PageFacts.missingFonts`),
// unless it is an operating system's: one `review` finding for each family, with no element, since
// the font is the page's.

import { UI_FONT_MISSING } from '../guidelines/ui-fonts.ts';
import { isSystemFont } from '../page/system-fonts.ts';
import type { VisitRule } from './types.ts';
import { ruleFinding } from './types.ts';

const fontMissing: VisitRule = {
  id: UI_FONT_MISSING.id,
  run(input) {
    const missing = input.facts.missingFonts.filter((family) => !isSystemFont(family));
    return missing.map((family) =>
      ruleFinding(input, {
        rule: UI_FONT_MISSING.id,
        severity: 'review',
        node: null,
        message: { key: `checkRule.${UI_FONT_MISSING.key}`, params: { family } },
        hint: { key: `checkHint.${UI_FONT_MISSING.key}`, params: {} },
      }),
    );
  },
};

export const UI_FONT_RULES: VisitRule[] = [fontMissing];
