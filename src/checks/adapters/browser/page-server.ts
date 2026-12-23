// The page server: a check's pages at their page address, answered from the disk by kitvas on
// 127.0.0.1, which a browser kitvas launched reaches through a host rule. Each context carries the
// token of its build folder in `ROOT_HEADER` and gets only files inside that folder, so a page's
// code cannot read the rest of the disk and send it out. A file is revalidated by its ETag: a kept
// page keeps what it loaded, and a catalog rebuilt at the same address is read again. The browser's
// own request for `/favicon.ico` gets an empty answer, so it logs nothing.

import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, isAbsolute, relative } from 'node:path';
import { CONTENT_TYPES, PAGE_ORIGIN, pageFile } from '../../../shared/index.ts';

/** The request header that carries the token of a context's build folder. */
export const ROOT_HEADER = 'x-kitvas-root';

export type PageServer = {
  port: number;
  /** A random token under which the server answers files inside `root`. */
  register(root: string): string;
  close(): Promise<void>;
};

/** The host of the page address, which the browser's host rule sends to the page server. */
export const PAGE_HOST = new URL(PAGE_ORIGIN).host;

/** Whether `file` is `root` or lies under it. */
export function inside(root: string, file: string): boolean {
  const from = relative(root, file);
  return !from.startsWith('..') && !isAbsolute(from);
}

/**
 * A GET or HEAD at the page address's host, of a file inside the root of its token, answers the
 * file; anything else answers 404 with a body, as the routing did, so `goto` does not throw. The
 * icon the browser asks for by itself, for a page that names none, answers 204: its 404 would be a
 * console error, which under the routing it never was.
 */
async function answer(
  roots: Map<string, string>,
  request: IncomingMessage,
  response: ServerResponse,
): Promise<void> {
  const ours =
    (request.method === 'GET' || request.method === 'HEAD') && request.headers.host === PAGE_HOST;
  if (ours && request.url === '/favicon.ico') {
    response.writeHead(204);
    response.end();
    return;
  }
  const token = request.headers[ROOT_HEADER];
  const root = typeof token === 'string' ? roots.get(token) : undefined;
  const file = pageFile(`${PAGE_ORIGIN}${request.url ?? ''}`);
  const asked = ours && root !== undefined && file !== undefined && inside(root, file);
  const found = asked ? await stat(file).catch(() => undefined) : undefined;
  if (file === undefined || found === undefined || !found.isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('Not found');
    return;
  }
  const headers = {
    'cache-control': 'no-cache',
    etag: `"${found.size.toString(36)}-${found.mtimeMs.toString(36)}"`,
  };
  if (request.headers['if-none-match'] === headers.etag) {
    response.writeHead(304, headers);
    response.end();
    return;
  }
  response.writeHead(200, {
    ...headers,
    'content-type': CONTENT_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'content-length': found.size,
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(file)
    .on('error', () => response.destroy())
    .pipe(response);
}

/** A page server on a free port of 127.0.0.1, with no root registered yet. */
export async function startPageServer(): Promise<PageServer> {
  const roots = new Map<string, string>();
  const server = createServer((request, response) => {
    answer(roots, request, response).catch(() => response.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  return {
    port: (server.address() as AddressInfo).port,
    register(root) {
      const token = randomUUID();
      roots.set(token, root);
      return token;
    },
    close: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}
