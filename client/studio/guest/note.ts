// What a guest's page says about the connection and the end, one line at a time. The connection's
// word stands until it is back, the end for good; a press on a link gets its answer only while
// nothing else is said.

/** After this long without a connection the page says the sharing may be over. */
export const LOST_MS = 60_000;

/** How long the answer to a press on a link shows. */
export const PRESSED_MS = 4_000;

/** Each is the end of its text's key, `guest.<word>`. */
export type NoteWord = 'again' | 'lost' | 'notShared' | 'over' | 'access' | 'left';

export function createNote(io: {
  /** Calls `fn` once after `ms`; the function it returns cancels that call. */
  after(ms: number, fn: () => void): () => void;
  show(word: NoteWord | null): void;
}) {
  let cancel = (): void => undefined;
  let standing = false;

  function put(word: NoteWord | null, stands: boolean): void {
    cancel();
    standing = stands;
    io.show(word);
  }

  return {
    health(state: 'open' | 'lost'): void {
      if (state === 'open') {
        if (standing) put(null, false);
        return;
      }
      put('again', true);
      cancel = io.after(LOST_MS, () => put('lost', true));
    },
    pressed(): void {
      if (standing) return;
      put('notShared', false);
      cancel = io.after(PRESSED_MS, () => put(null, false));
    },
    end(why: 'over' | 'access' | 'left'): void {
      put(why, true);
    },
  };
}
