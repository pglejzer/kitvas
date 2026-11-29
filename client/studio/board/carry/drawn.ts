// Waiting for a frame of the canvas to draw (plan 31, part B): a carry's figure or picture stays
// until the frame that takes it draws, and a palette component's catalog preview stands in a new
// thing until the thing's frame draws it (`standIn`). None waits longer than `HOLD_MS`.

import type { FrameMessage } from '../../../channel/protocol.ts';
import { type Frame, frameMessage } from '../../frames.ts';
import type { BoardView } from '../board.ts';

/** A figure held over a card, or a picture, waits at most this long for the frame that draws. */
export const HOLD_MS = 5_000;

/** Settles at the first message of `frame` that `hears` takes, or after `HOLD_MS`. */
export function waitFor(frame: Frame, hears: (message: FrameMessage) => boolean): Promise<void> {
  return new Promise((done) => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), HOLD_MS);
    stop.signal.addEventListener('abort', () => {
      clearTimeout(timer);
      done();
    });
    window.addEventListener(
      'message',
      (event) => {
        const heard = frameMessage([frame], event);
        if (heard && hears(heard.message)) stop.abort();
      },
      { signal: stop.signal },
    );
  });
}

/** The thing's frame drew it (a box of some width), or the time is up. */
export const drawnBy = (frame: Frame | undefined): Promise<void> =>
  frame
    ? waitFor(frame, (message) => message.type === 'box' && message.width > 0)
    : Promise.resolve();

/**
 * A palette component dropped on the board: its catalog preview (`src`) stands in the figure of the
 * new thing `name` until the thing's frame draws it.
 */
export function standIn(view: BoardView, name: string, src: string): void {
  const figure = view.things().find((one) => one.thing.name === name)?.figure;
  if (!figure) return;
  const picture = document.createElement('img');
  picture.className = 'board-stand';
  picture.alt = '';
  picture.src = src;
  figure.append(picture);
  void drawnBy(view.frameOf(name)).then(() => picture.remove());
}
