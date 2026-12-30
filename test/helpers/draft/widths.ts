import type { LayoutWidth } from '../../../src/checks/index.ts';

/** A width at which a fixed bar goes away, as the walk through the widths keeps it. */
export const BAR_WIDTH: LayoutWidth = {
  width: 970,
  changes: [
    {
      change: 'hidden',
      kind: 'nav',
      text: { pageText: 'Home Cart' },
      before: 'shown, fixed',
      after: 'hidden',
      type: { before: '16px', after: '16px' },
    },
  ],
};
