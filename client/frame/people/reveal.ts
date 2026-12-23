// "Show where Anna is" (plan 69): brings a place of the page, or one of its elements, into view.
// What is in view already does not move (`revealBlock`).

import type { FrameBox } from '../../channel/canvas-protocol.ts';
import type { PeopleStudioBody } from '../../channel/people-protocol.ts';
import { copyAt } from '../edit/items.ts';
import { boxOf, revealBlock } from '../page/canvas.ts';

type Reveal = Extract<PeopleStudioBody, { type: 'reveal' }>;

/** Where it lies in the view afterwards: a box of no size for a place, `null` for no element. */
export function reveal(wanted: Reveal): FrameBox | null {
  if ('at' in wanted) {
    const { x, y } = wanted.at;
    const across = revealBlock(x - scrollX, x - scrollX, innerWidth);
    const down = revealBlock(y - scrollY, y - scrollY, innerHeight);
    if (across || down) {
      window.scrollTo({
        left: across ? x - innerWidth / 2 : scrollX,
        top: down ? y - innerHeight / 2 : scrollY,
        behavior: 'instant',
      });
    }
    return { x: x - scrollX, y: y - scrollY, width: 0, height: 0 };
  }
  const element = copyAt(wanted.element.id, wanted.element.item);
  if (!element) return null;
  const rect = element.getBoundingClientRect();
  const block = revealBlock(rect.top, rect.bottom, innerHeight);
  element.scrollIntoView({ block: block ?? 'nearest', inline: 'nearest', behavior: 'instant' });
  return boxOf(element.getBoundingClientRect());
}
