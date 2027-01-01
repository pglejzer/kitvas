// What a published page imports as `kitvas-frame`: the draft on its own, with no studio and no
// channel. A link that leads out of the screen loads nothing, as in the studio.

import { firstRender } from './page/first-render.ts';
import { keepPage } from './page/links.ts';
import type { Bundle } from './page/swap.ts';

export { holdShared } from './page/shared-values.ts';

export function startFrame(input: Bundle): void {
  firstRender(input);
  keepPage();
}
