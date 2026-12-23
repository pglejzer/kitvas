// "Show where Anna is": once, by a press. Her selection when she has one, else her pointer. A frame
// is asked to bring it into view and says where it lies then; the canvas goes there at the zoom it
// has. The latest press wins over an answer that is still on its way.

import type { ElementRef } from '../../../src/shared/values/share.ts';
import type { FrameBox } from '../../channel/canvas-protocol.ts';
import type { PeopleStudioBody } from '../../channel/people-protocol.ts';
import type { Canvas } from '../canvas/canvas.ts';
import type { CardList } from '../canvas/card-list.ts';
import { type Frame, sendPeople } from '../frames.ts';
import type { Located } from './people.ts';

type Waiting = { frame: Frame; heard(box: FrameBox | null): void };

export function createShowWhere(io: {
  of(who: string): Located;
  lead: Frame;
  list: Pick<CardList, 'frames' | 'thing' | 'widthOf'>;
  canvas: Pick<Canvas, 'worldBox' | 'view' | 'go'>;
}) {
  const { lead, list, canvas } = io;
  let waiting: Waiting | undefined;
  /** The answers each frame still owes: only the one to the last question counts. */
  const owed = new Map<Frame, number>();

  function go(frame: Frame, box: FrameBox): void {
    const { x, y, width, height } = canvas.worldBox(frame, box);
    canvas.go({ x: x + width / 2, y: y + height / 2, zoom: canvas.view().zoom });
  }

  /** Asks `frames` one after another until one has it. */
  function ask(frames: Frame[], body: PeopleStudioBody): Promise<boolean> {
    return new Promise((resolve) => {
      function next(): void {
        const frame = frames.shift();
        if (!frame) {
          waiting = undefined;
          resolve(false);
          return;
        }
        waiting = {
          frame,
          heard(box) {
            if (!box) return next();
            waiting = undefined;
            go(frame, box);
            resolve(true);
          },
        };
        owed.set(frame, (owed.get(frame) ?? 0) + 1);
        sendPeople(frame, body);
      }
      next();
    });
  }

  /** The frames that can say where something lies: a frame that is not drawn (a thing in Preview)
   * cannot. */
  const drawnFrames = (): Frame[] =>
    [lead, ...list.frames().filter((frame) => frame !== lead)].filter(
      (frame) => frame.ready && frame.element.getClientRects().length > 0,
    );

  /** Brings `element` into view. */
  function reveal(element: ElementRef): Promise<boolean> {
    waiting = undefined;
    return ask(drawnFrames(), { type: 'reveal', element });
  }

  return {
    reveal,
    /** `true` when the canvas moved, `false` when there is nothing to show. */
    show(who: string): Promise<boolean> {
      waiting = undefined;
      const { element, at } = io.of(who);
      if (element) return reveal(element);
      if (!at) return Promise.resolve(false);
      if (at.on === 'board') {
        go(lead, { x: at.x, y: at.y, width: 0, height: 0 });
        return Promise.resolve(true);
      }
      const frames = drawnFrames().filter((frame) =>
        at.on === 'thing'
          ? list.thing(frame) === at.name
          : list.thing(frame) === null && list.widthOf(frame) === at.width,
      );
      // No card of that width here: the element says where.
      if (at.on === 'card' && at.over && frames.length === 0) return reveal(at.over);
      return ask(frames, { type: 'reveal', at: { x: at.x, y: at.y } });
    },
    revealed(frame: Frame, box: FrameBox | null): void {
      const left = (owed.get(frame) ?? 0) - 1;
      if (left < 0) return;
      owed.set(frame, left);
      if (left === 0 && waiting?.frame === frame) waiting.heard(box);
    },
    /** A frame that loaded again owes nothing any more. */
    forget(frame: Frame): void {
      owed.delete(frame);
    },
  };
}
