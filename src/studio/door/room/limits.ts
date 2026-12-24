// How much one person may say, and how little a slow connection is sent.

/**
 * The most messages of one person in a span of `ms`; what comes on top is dropped. An act on a
 * comment writes a file and is told to everybody: a quick row of thumbs passes, and nobody writes
 * more than one a second for long. `all` counts every message and `enter` every new connection,
 * and what goes over them is no page of ours, so its line ends: a tab says a pointer at most 20
 * times a second, a guest has at most four tabs, and after a break a page tries again only after
 * 1, 2, 4, 8 and 10 seconds.
 */
const MOST = {
  pointer: { most: 25, ms: 1_000 },
  comment: { most: 5, ms: 5_000 },
  other: { most: 5, ms: 1_000 },
  all: { most: 200, ms: 1_000 },
  enter: { most: 20, ms: 10_000 },
};

/** Whether one more message may pass, each kind counted in its own span. */
export function createLimit(now: () => number): (kind: keyof typeof MOST) => boolean {
  const counts = new Map<keyof typeof MOST, { since: number; said: number }>();
  return (kind) => {
    const { most, ms } = MOST[kind];
    let count = counts.get(kind);
    if (count === undefined || now() - count.since >= ms) {
      count = { since: now(), said: 0 };
      counts.set(kind, count);
    }
    count.said += 1;
    return count.said <= most;
  };
}

/**
 * What waits for one connection: one message is on its way, and of each kind at most one waits, the
 * newest in the place of the one before it. So a slow line gets fewer moves, never a queue.
 */
export function createOutbox(
  send: (text: string, done: () => void) => void,
): (kind: string, message: unknown) => void {
  const waiting = new Map<string, unknown>();
  let onItsWay = false;
  const next = (): void => {
    const [first] = waiting;
    onItsWay = first !== undefined;
    if (first === undefined) return;
    const [kind, message] = first;
    waiting.delete(kind);
    send(JSON.stringify(message), next);
  };
  return (kind, message) => {
    // The whole list says all a waiting comment would, and may go out before it: the older one
    // would then have the last word.
    if (kind === 'comments') {
      for (const one of waiting.keys()) if (one.startsWith('comment ')) waiting.delete(one);
    }
    waiting.set(kind, message);
    if (!onItsWay) next();
  };
}
