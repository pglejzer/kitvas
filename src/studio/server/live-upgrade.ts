// The one WebSocket of the studio's own server: the host's page joins the room of its sharing. It is
// checked as a write is; any other upgrade is a bare 404.

import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { originAllowed } from '../security/request-checks.ts';
import type { Sharing } from '../share/sharing.ts';
import { hasPageCookie, type StudioContext } from './studio-handler.ts';
import { checkTransport, requestTarget } from './transport.ts';

const LIVE_PATH = '/api/v1/share/live';

const NOT_FOUND = 'HTTP/1.1 404 Not Found\r\nConnection: close\r\nContent-Length: 0\r\n\r\n';

type Context = Pick<StudioContext, 'port' | 'pageSecret' | 't'>;

function isHost(ctx: Context, request: IncomingMessage): boolean {
  try {
    const host = checkTransport(request, ctx.port, ctx.t);
    const { path } = requestTarget(request, ctx.t);
    return (
      path === LIVE_PATH &&
      originAllowed(request.headers.origin, host) &&
      hasPageCookie(ctx, request)
    );
  } catch {
    return false;
  }
}

export function liveUpgrade(ctx: Context, sharing: Pick<Sharing, 'view' | 'connect'>) {
  return (request: IncomingMessage, socket: Duplex, head: Buffer): void => {
    // First of all: an unheard error of a socket, a refused one too, ends the whole studio.
    socket.on('error', () => undefined);
    if (isHost(ctx, request) && sharing.view().on) sharing.connect(request, socket, head);
    else socket.end(NOT_FOUND, () => socket.destroy());
  };
}
