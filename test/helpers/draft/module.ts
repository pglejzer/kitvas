import type { PageModule } from '../../../src/checks/index.ts';

/** A repeated card as the capture of a rework keeps it. */
export const CARD_MODULE: PageModule = {
  id: 'module-1',
  kind: 'repeated',
  count: 6,
  near: 'Popular',
  picture: 'modules/module-1.png',
  measures: {
    size: [300, 246],
    padding: [16, 16, 16, 16],
    gap: [8, 8],
    layout: 'column',
    ground: '#ffffff',
    border: '1px solid #cccccc',
    radius: 8,
    shadow: null,
    parts: [
      { kind: 'picture', size: [266, 100] },
      { kind: 'heading', size: [266, 24], fontSize: 20, weight: 600, colour: '#111111' },
    ],
    columns: 3,
    between: [20, 30],
  },
};
