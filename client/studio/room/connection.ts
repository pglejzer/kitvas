// The live connection of a sharing, the same on the host's draft page and on a guest's: it reads what
// the room says, and connects again by itself after a break until the sharing ends or the page
// closes it.

import { isRecord } from '../../../src/shared/values/guards.ts';
import type { GuestMessage, HostMessage, RoomMessage } from '../../../src/shared/values/share.ts';

/** The waits before each try after a break; the last one repeats. */
const TRIES_MS = [1_000, 2_000, 4_000, 8_000, 10_000];

/** A record, so that a type of message left out of it does not compile. */
const TYPES: Record<RoomMessage['type'], true> = {
  hello: true,
  people: true,
  shown: true,
  pointer: true,
  select: true,
  comments: true,
  comment: true,
  scroll: true,
  ended: true,
};

const isRoomMessage = (value: unknown): value is RoomMessage =>
  isRecord(value) && typeof value.type === 'string' && Object.hasOwn(TYPES, value.type);

/** What came in, when it is a message this page knows; a newer studio may say more. */
function read(data: unknown): RoomMessage | undefined {
  if (typeof data !== 'string') return undefined;
  try {
    const value: unknown = JSON.parse(data);
    return isRoomMessage(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Connects to `address` (`ws:` or `wss:`). `health` says `open` with each `hello`, before `hear`
 * gets it, and `lost` once a break. `say` drops a message while nothing is connected and answers
 * `false`: what must reach the room is said again at `open`.
 */
export function connectRoom<M extends GuestMessage | HostMessage>(
  address: string,
  hear: (message: RoomMessage) => void,
  health: (state: 'open' | 'lost') => void,
): { say(message: M): boolean; close(): void } {
  let socket: WebSocket;
  let tries = 0;
  let lost = false;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function close(): void {
    closed = true;
    clearTimeout(timer);
    socket.close();
  }

  function open(): void {
    socket = new WebSocket(address);
    socket.addEventListener('message', (event) => {
      const message = closed ? undefined : read(event.data);
      if (!message) return;
      if (message.type === 'hello') {
        tries = 0;
        lost = false;
        health('open');
      }
      hear(message);
      if (message.type === 'ended') close();
    });
    // A connection that could not be made ends here too.
    socket.addEventListener('close', () => {
      if (closed) return;
      if (!lost) {
        lost = true;
        health('lost');
      }
      timer = setTimeout(open, TRIES_MS[Math.min(tries, TRIES_MS.length - 1)]);
      tries += 1;
    });
  }

  open();
  return {
    say(message) {
      if (socket.readyState !== WebSocket.OPEN) return false;
      socket.send(JSON.stringify(message));
      return true;
    },
    close,
  };
}
