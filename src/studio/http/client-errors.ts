// What the studio's servers answer to a request node:http cannot parse.

import { type Server, STATUS_CODES } from 'node:http';
import type { Duplex } from 'node:stream';
import { problemType } from './problem.ts';
import { PROBLEM_TYPE } from './reply.ts';

/** Statuses for parse errors of node:http; anything else is 400. */
const CLIENT_ERROR_STATUS: Record<string, number> = {
  HPE_HEADER_OVERFLOW: 431,
  ERR_HTTP_REQUEST_TIMEOUT: 408,
};

/**
 * Requests node:http cannot parse (a repeated Content-Length, oversized headers, a timeout) get a
 * problem response with the origin's headers, instead of node's bare one.
 */
export function answerClientErrors(
  server: Server,
  headersFor: () => Record<string, string>,
  detail: string,
): void {
  server.on('clientError', (error: Error, socket: Duplex) => {
    const code = (error as NodeJS.ErrnoException).code ?? '';
    if (code === 'ECONNRESET' || !socket.writable) {
      socket.destroy();
      return;
    }
    const status = CLIENT_ERROR_STATUS[code] ?? 400;
    const title = STATUS_CODES[status] ?? 'Bad Request';
    const body = JSON.stringify({
      type: problemType('REQUEST_INVALID'),
      title,
      status,
      detail,
      code: 'REQUEST_INVALID',
    });
    const headers = {
      ...headersFor(),
      'content-type': PROBLEM_TYPE,
      'content-length': String(Buffer.byteLength(body)),
      connection: 'close',
    };
    const lines = Object.entries(headers).map(([name, value]) => `${name}: ${value}`);
    socket.end(`HTTP/1.1 ${status} ${title}\r\n${lines.join('\r\n')}\r\n\r\n${body}`);
  });
}
