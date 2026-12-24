// What goes out of this page's one pointer, wherever it is told from: a frame, or the canvas around
// the cards. At most one message in `POINTER_EVERY_MS`, the newest, and the last one always goes; a
// tap goes at once. No DOM.

import { type Place, POINTER_EVERY_MS } from '../../../src/shared/values/share.ts';

export function createPointers(
  say: (at: Place | null, tap: boolean) => void,
  after: (ms: number, run: () => void) => () => void,
) {
  /** The place said last; the room starts with none. */
  let said = 'null';
  let next: Place | null = null;
  /** The frame that told the newest place; `undefined` for the page itself. */
  let source: string | undefined;
  let cancel: (() => void) | undefined;

  function flush(): void {
    cancel = undefined;
    const written = JSON.stringify(next);
    if (written === said) return;
    said = written;
    say(next, false);
  }

  return {
    move(at: Place | null, frame?: string): void {
      // "Gone" takes back only its sender's own place. A frame's may follow the place reached since;
      // the page's comes when the cloud opens over where the pointer entered a frame.
      if (at === null && frame !== source) return;
      source = frame;
      next = at;
      cancel ??= after(POINTER_EVERY_MS, flush);
    },
    tap(at: Place, frame?: string): void {
      cancel?.();
      cancel = undefined;
      source = frame;
      // A tap is gone from the other pages in a moment: the same place may be said again.
      said = '';
      say(at, true);
    },
  };
}
