// The scrolled area of the board (plan 31), in world pixels: the box around the content and the
// view, with one `room` past both on every side, so a pan never runs out of board.

import { type Box, type Size, unionBox } from '../../canvas/zoom.ts';

/**
 * `content` is the box around the cards and every thing, `view` the world box the scroller shows
 * now, `room` the scroller's size divided by the zoom.
 */
export function boardArea(content: Box, view: Box, room: Size): Box {
  const around = unionBox([content, view]) ?? content;
  return {
    x: around.x - room.width,
    y: around.y - room.height,
    width: around.width + 2 * room.width,
    height: around.height + 2 * room.height,
  };
}
