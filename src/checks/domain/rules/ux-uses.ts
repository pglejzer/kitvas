// Rules: what the uses of a page found. A press pass that a use ended early (`ux/press-stopped`),
// a layer a use opened that the page paints over (`ui/covered-popup`), and a field the browser
// refuses once its form is filled (`ux/form-refused`).

import {
  UI_COVERED_POPUP,
  UI_OVERLAP_AFTER_USE,
  UX_FORM_REFUSED,
  UX_PRESS_STOPPED,
} from '../guidelines/ux-uses.ts';
import { ruleFinding, type VisitRule } from './types.ts';

const pressStopped: VisitRule = {
  id: UX_PRESS_STOPPED.id,
  run(input) {
    const left = input.facts.pressLeft;
    if (left === null) return [];
    return [
      ruleFinding(input, {
        rule: UX_PRESS_STOPPED.id,
        severity: 'review',
        node: left.node,
        message: {
          key: 'checkRule.uxPressStopped',
          params: { name: left.name, unused: left.unused },
        },
        hint: { key: 'checkHint.uxPressStopped', params: {} },
        // The draft gives the control what its press does, a kit's button too.
        kit: 'keep',
      }),
    ];
  },
};

const coveredPopup: VisitRule = {
  id: UI_COVERED_POPUP.id,
  run(input) {
    return input.facts.press
      .filter((read) => read.covered)
      .map((read) =>
        ruleFinding(input, {
          rule: UI_COVERED_POPUP.id,
          severity: 'fix',
          node: read.node,
          message: { key: 'checkRule.uiCoveredPopup', params: { name: read.name } },
          hint: { key: 'checkHint.uiCoveredPopup', params: {} },
        }),
      );
  },
};

const overlapAfterUse: VisitRule = {
  id: UI_OVERLAP_AFTER_USE.id,
  run(input) {
    const { nodes } = input.facts;
    return input.facts.press.flatMap((read) =>
      read.overlapping.flatMap(([first, second]) => {
        const a = nodes[first];
        const b = nodes[second];
        if (!a || !b) return [];
        return [
          ruleFinding(input, {
            rule: UI_OVERLAP_AFTER_USE.id,
            severity: UI_OVERLAP_AFTER_USE.severity,
            // The page's root names nothing a person can find: the finding sits on the other text.
            node: second === 0 && first !== 0 ? first : second,
            message: {
              key: `checkRule.${UI_OVERLAP_AFTER_USE.key}`,
              params: {
                name: read.name,
                first: a.text?.sample ?? '',
                second: b.text?.sample ?? '',
              },
            },
            hint: { key: `checkHint.${UI_OVERLAP_AFTER_USE.key}`, params: {} },
          }),
        ];
      }),
    );
  },
};

const formRefused: VisitRule = {
  id: UX_FORM_REFUSED.id,
  run(input) {
    return input.facts.refused.map((field) =>
      ruleFinding(input, {
        rule: UX_FORM_REFUSED.id,
        severity: 'fix',
        node: field.node,
        message: {
          key: 'checkRule.uxFormRefused',
          params: { name: field.name, constraint: field.constraint },
        },
        hint: { key: 'checkHint.uxFormRefused', params: {} },
        // The draft passes the props that decide what a kit's field takes.
        kit: 'keep',
      }),
    );
  },
};

export const UX_USES_RULES: readonly VisitRule[] = [
  pressStopped,
  coveredPopup,
  overlapAfterUse,
  formRefused,
];
