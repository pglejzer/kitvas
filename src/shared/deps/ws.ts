// The only place that loads ws, the server's side of a WebSocket: when a sharing starts, never before,
// so no other command waits for it or fails without it.

import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { defaultDepRoots, loadDep } from './deps.ts';

/** One open connection: the members of ws kitvas calls, and nothing more, as it ships no types. */
export type LiveSocket = {
  /** `done` once the text left for the network, or with the error that kept it. */
  send(text: string, done: (error?: Error) => void): void;
  ping(): void;
  close(): void;
  /** Ends the connection at once, with no goodbye. */
  terminate(): void;
  on(event: 'message', hear: (data: Buffer, isBinary: boolean) => void): void;
  on(event: 'close' | 'pong', hear: () => void): void;
  /** Must be heard before anything else happens to the socket: an unheard one ends the process. */
  on(event: 'error', hear: (error: Error) => void): void;
};

export type SocketServer = {
  /** Answers an upgrade the caller has checked; `ready` gets the open connection. */
  handleUpgrade(
    request: IncomingMessage,
    socket: Duplex,
    head: Buffer,
    ready: (socket: LiveSocket) => void,
  ): void;
};

export type Ws = {
  WebSocketServer: new (options: {
    noServer: true;
    clientTracking: false;
    perMessageDeflate: false;
    maxPayload: number;
    /** The most pieces one message may come in. */
    maxFragments: number;
    /** How long a closing connection may take to say goodbye. */
    closeTimeout: number;
  }) => SocketServer;
};

export const loadWs = (): Promise<Ws> => loadDep<Ws>('ws', defaultDepRoots());
