// Waiting for a frame of the canvas to draw (plan 31, part B): a carry's figure or picture stays
// until the frame that takes it draws, and a palette component's catalog preview stands in a new
// thing until the thing's frame draws it (`standIn`). None waits longer than `HOLD_MS`.
// An element carried out of a card that cannot draw on its own (its render throws without its
// parent, or it draws nothing without the parent's box) comes back at once (`drawnOrBack`).

import type { EditOp } from '../../../../src/edit/index.ts';
import type { FrameMessage } from '../../../channel/protocol.ts';
import type { Box } from '../../canvas/zoom.ts';
import type { EditorContext } from '../../edit/context.ts';
import { text } from '../../edit/texts.ts';
import { toast } from '../../edit/toast.ts';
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
 * What a new thing's frame told of the element its root holds (`box`, past the boxes of a build
 * that lacks the thing): it `drew` it, wider and taller than nothing; its render `threw`; it drew
 * it `empty`, of no width or no height, every time until `HOLD_MS` (an image may still load); or
 * it told nothing more (`silent`).
 */
export type Drawn = 'drew' | 'threw' | 'empty' | 'silent';

/** What `frame` tells of its thing's element (`Drawn`); `silent` for no frame. */
export async function drawnOf(frame: Frame | undefined): Promise<Drawn> {
  let drawn: Drawn = 'silent';
  if (frame === undefined) return drawn;
  await waitFor(frame, (message) => {
    if (message.type !== 'box' || message.thing === 'missing') return false;
    const { width, height } = message.held;
    drawn = message.thing === 'threw' ? 'threw' : width > 0 && height > 0 ? 'drew' : 'empty';
    return drawn !== 'empty';
  });
  return drawn;
}

/**
 * An element carried out of its card cannot draw alone: its render threw, or it had a box in the
 * card (`had`, wider and taller than nothing) and draws none in its thing.
 */
export const cannotDraw = (drawn: Drawn, had: Box | null): boolean =>
  drawn === 'threw' || (drawn === 'empty' && had !== null && had.width > 0 && had.height > 0);

/**
 * After a carry out of a card wrote `ops` (a move, a row or a copy): the wait for the first new
 * thing's frame, whose element stood in its card at `had`. When that element cannot draw alone,
 * the carry is undone while it is still the history's last step (a step the person made after it
 * is never undone), and the note says why. A frame that tells nothing leaves the thing as it is.
 */
export async function drawnOrBack(
  ctx: Pick<EditorContext, 'main' | 'history'>,
  frame: Frame | undefined,
  had: Box | null,
  ops: readonly EditOp[],
): Promise<void> {
  if (!cannotDraw(await drawnOf(frame), had)) return;
  if (await ctx.history.undo(ops)) toast(ctx.main, text('board.bound.parent'));
}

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
