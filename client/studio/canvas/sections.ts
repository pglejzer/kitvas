// The sections a card shows (plan 31, CA2): the board snaps a moved thing to them, so at a press
// it asks each card's frame where its section roots are now (`sections`), and the frame answers
// every one its view meets, cut to the view (`section-boxes`). An answer that does not come in
// `SECTIONS_WAIT_MS` (a frame still loading, or a thing's own frame) is none: the snapping goes on
// without that card's sections. The canvas turns the boxes into world pixels.

import type { FrameBox } from '../../channel/canvas-protocol.ts';
import type { Frame } from '../frames.ts';
import { sendSections } from './frame-link.ts';

export const SECTIONS_WAIT_MS = 300;

export type SectionAsk = {
  /** The section roots `frame` shows, in its view's pixels; none after `SECTIONS_WAIT_MS`. */
  ask(frame: Frame): Promise<readonly FrameBox[]>;
  /** A frame's `section-boxes`; one for no question asked of it is dropped. */
  heard(frame: Frame, request: number, boxes: readonly { box: FrameBox }[]): void;
};

export function createSectionAsk(): SectionAsk {
  let asked = 0;
  const waiting = new Map<number, { frame: Frame; done(boxes: readonly FrameBox[]): void }>();
  return {
    ask(frame) {
      asked += 1;
      const request = asked;
      return new Promise((resolve) => {
        const timer = setTimeout(() => done([]), SECTIONS_WAIT_MS);
        function done(boxes: readonly FrameBox[]): void {
          clearTimeout(timer);
          waiting.delete(request);
          resolve(boxes);
        }
        waiting.set(request, { frame, done });
        sendSections(frame, request);
      });
    },
    heard(frame, request, boxes) {
      const one = waiting.get(request);
      if (one?.frame === frame) one.done(boxes.map((item) => item.box));
    },
  };
}
