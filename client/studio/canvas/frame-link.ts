// What the canvas tells a prototype frame (plan 15, task B; plan 31), and where a frame's own
// viewport is on the page. A sandboxed frame has an opaque origin, so the target is `*`; nothing
// secret is ever sent.

import type {
  CanvasStudioMessage,
  LocatedBox,
  SectionAnchor,
} from '../../channel/canvas-protocol.ts';
import type { Frame } from '../frames.ts';

function post(frame: Frame, message: CanvasStudioMessage): void {
  frame.element.contentWindow?.postMessage(message, '*');
}

/** Where an element is (`located` answers): for "zoom to selection" and "Every width". */
export function sendLocate(frame: Frame, request: number, id: string): void {
  post(frame, { kitvas: 1, channel: frame.channel, type: 'locate', request, id });
}

/** Tells a frame the zoom, so its element labels keep one size on the screen. */
export function sendZoom(frame: Frame, value: number): void {
  post(frame, { kitvas: 1, channel: frame.channel, type: 'zoom', value });
}

/** Scrolls the page in a frame to `anchor`'s section where it has it, else to `ratio` of it. */
export function sendScrollTo(frame: Frame, ratio: number, anchor?: SectionAnchor): void {
  const to = anchor === undefined ? {} : { anchor };
  post(frame, { kitvas: 1, channel: frame.channel, type: 'scroll-to', ratio, ...to });
}

/** Where the section roots of the page are now (`section-boxes` answers). */
export function sendSections(frame: Frame, request: number): void {
  post(frame, { kitvas: 1, channel: frame.channel, type: 'sections', request });
}

/** An answer that does not come in this long is none: the frame is still loading. */
const LOCATE_WAIT_MS = 300;
/** Their requests count from here: above the canvas's own and below the anchor's (`anchor.ts`). */
const FIRST_LOCATE = 400_000_000;

export type Locates = {
  /**
   * Where the element is as the frame shows it now, with no scrolling; `null`: not there. `item`:
   * that copy of it, the first without.
   */
  ask(frame: Frame, id: string, item?: number): Promise<LocatedBox | null>;
  /** A `located` of a frame; `true` when it answers a question of `ask`, which then holds it. */
  heard(frame: Frame, request: number, box: LocatedBox | null): boolean;
};

export function createLocates(): Locates {
  let asked = FIRST_LOCATE;
  const waiting = new Map<number, { frame: Frame; done(box: LocatedBox | null): void }>();
  return {
    ask(frame, id, item) {
      asked += 1;
      const request = asked;
      return new Promise((resolve) => {
        const timer = setTimeout(() => done(null), LOCATE_WAIT_MS);
        function done(box: LocatedBox | null): void {
          clearTimeout(timer);
          waiting.delete(request);
          resolve(box);
        }
        waiting.set(request, { frame, done });
        const { channel } = frame;
        const copy = item === undefined ? {} : { item };
        post(frame, { kitvas: 1, channel, type: 'locate', request, id, ...copy, scroll: false });
      });
    },
    heard(frame, request, box) {
      const one = waiting.get(request);
      if (one?.frame === frame) one.done(box);
      return one !== undefined;
    },
  };
}

/** The corner of a frame's own viewport on the page: inside its border. */
export function contentCorner(frame: Frame, zoom: number): { left: number; top: number } {
  const rect = frame.element.getBoundingClientRect();
  return {
    left: rect.left + frame.element.clientLeft * zoom,
    top: rect.top + frame.element.clientTop * zoom,
  };
}
