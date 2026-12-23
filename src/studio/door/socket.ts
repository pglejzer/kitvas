// The WebSocket's side of the door: an upgrade that may pass becomes an open connection, any other
// gets the bare 404. Every socket has an `error` listener before anything else happens to it: an
// unheard one ends the whole studio.

import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { type LiveSocket, loadWs } from '../../shared/deps/ws.ts';

const MAX_MESSAGE = 16 * 1024;
/** How long a connection that is told to close may take. */
const CLOSE_MS = 1_000;

/** The socket is destroyed, or ws closes the connection, by itself; there is nothing left to do. */
const heardError = (): void => undefined;

export const guardSocket = (socket: Duplex): void => {
  socket.on('error', heardError);
};

/**
 * The bare 404 of an upgrade, or of a request node cannot read: written by hand, as no response of
 * `node:http` belongs to either.
 */
export function refuse(socket: Duplex): void {
  // Destroyed once it is out: a peer that never closes its side would keep the door from closing.
  socket.end('HTTP/1.1 404 Not Found\r\nconnection: close\r\ncontent-length: 0\r\n\r\n', () =>
    socket.destroy(),
  );
}

export type OpenSocket = (
  request: IncomingMessage,
  socket: Duplex,
  head: Buffer,
  ready: (live: LiveSocket) => void,
) => void;

export async function loadSockets(): Promise<OpenSocket> {
  const { WebSocketServer } = await loadWs();
  const server = new WebSocketServer({
    noServer: true,
    clientTracking: false,
    perMessageDeflate: false,
    maxPayload: MAX_MESSAGE,
    // A message in thousands of tiny pieces is held piece by piece; a browser sends one this small whole.
    maxFragments: 16,
    closeTimeout: CLOSE_MS,
  });
  return (request, socket, head, ready) =>
    server.handleUpgrade(request, socket, head, (live) => {
      live.on('error', heardError);
      ready(live);
    });
}
