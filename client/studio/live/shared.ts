// One events stream for all the open tabs of a studio. A browser opens at most six connections to
// one address and a stream keeps one for as long as its tab is open, so a stream for each tab left
// the seventh tab waiting. One tab reads, the one that holds the web lock, and tells the others
// what it hears; when it goes, the next one goes on from the last event they all heard.

import { readEvents, type StreamEvent, type StreamHealth } from './sse.ts';

/** The name of the lock and of the channel; the browser keeps both apart for each studio's address. */
const NAME = 'kitvas-events';

type Told = StreamEvent | keyof StreamHealth;

/** Hears the stream at `url` until `signal` aborts, through this tab or another one of the studio. */
export function hearEvents(
  url: string,
  onEvent: (event: StreamEvent) => void,
  signal: AbortSignal,
  health: StreamHealth,
): void {
  const others = new BroadcastChannel(NAME);
  signal.addEventListener('abort', () => others.close());
  let lastId = '';
  const hear = (told: Told): void => {
    if (typeof told === 'string') health[told]();
    else {
      lastId = told.id ?? lastId;
      onEvent(told);
    }
  };
  const tell = (told: Told): void => {
    others.postMessage(told);
    hear(told);
  };
  others.onmessage = (message: MessageEvent<Told>) => hear(message.data);
  navigator.locks
    .request(NAME, { signal }, () =>
      readEvents(
        url,
        tell,
        signal,
        { opened: () => tell('opened'), lost: () => tell('lost') },
        lastId,
      ),
    )
    .catch((error: unknown) => {
      // A tab that goes while another one reads gives up its place in the queue.
      if (!signal.aborted) reportError(error);
    });
}
