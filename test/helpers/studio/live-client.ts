// A WebSocket by hand, so every header and every byte is the test's: a browser's and Node's own client
// set `Origin` and `Cookie` themselves and send no broken frame.

import { randomBytes } from 'node:crypto';
import { request } from 'node:http';
import type { Duplex } from 'node:stream';

export type LiveClient = {
  /** Every message heard so far, parsed. */
  heard: Record<string, unknown>[];
  /** The first message `wanted` takes, one heard already too; rejects after 2 s. */
  next(wanted: (message: Record<string, unknown>) => boolean): Promise<Record<string, unknown>>;
  say(message: unknown): void;
  /** Bytes as they are, for broken ones. */
  raw(bytes: Buffer): void;
  closed: Promise<void>;
  end(): void;
};

const TEXT = 1;
const CLOSE = 8;
const PING = 9;
const PONG = 10;

/** A client's frame. It has to be masked; a mask of zeros leaves the bytes as they are. */
function frame(kind: number, payload: Buffer): Buffer {
  const mask = Buffer.alloc(4);
  if (payload.length < 126) {
    return Buffer.concat([Buffer.from([0x80 | kind, 0x80 | payload.length]), mask, payload]);
  }
  const head = Buffer.from([0x80 | kind, 0x80 | 126, 0, 0]);
  head.writeUInt16BE(payload.length, 2);
  return Buffer.concat([head, mask, payload]);
}

/** The first whole frame of a server's bytes, and what comes after it. */
function firstFrame(bytes: Buffer): { kind: number; payload: Buffer; rest: Buffer } | undefined {
  if (bytes.length < 2) return undefined;
  const short = bytes.readUInt8(1);
  const from = short === 127 ? 10 : short === 126 ? 4 : 2;
  if (bytes.length < from) return undefined;
  const length =
    short === 127
      ? Number(bytes.readBigUInt64BE(2))
      : short === 126
        ? bytes.readUInt16BE(2)
        : short;
  if (bytes.length < from + length) return undefined;
  return {
    kind: bytes.readUInt8(0) & 15,
    payload: bytes.subarray(from, from + length),
    rest: bytes.subarray(from + length),
  };
}

function clientOver(socket: Duplex, head: Buffer): LiveClient {
  const heard: LiveClient['heard'] = [];
  const waiting = new Set<(message: Record<string, unknown>) => void>();
  let bytes = Buffer.alloc(0);
  const take = (more: Buffer): void => {
    bytes = Buffer.concat([bytes, more]);
    for (let one = firstFrame(bytes); one !== undefined; one = firstFrame(bytes)) {
      bytes = Buffer.from(one.rest);
      if (one.kind === PING) socket.write(frame(PONG, one.payload));
      if (one.kind === CLOSE) socket.end(frame(CLOSE, one.payload));
      if (one.kind !== TEXT) continue;
      const message = JSON.parse(one.payload.toString('utf8')) as Record<string, unknown>;
      heard.push(message);
      for (const hear of waiting) hear(message);
    }
  };
  // The server may cut the line at once; that is an end like any other.
  socket.on('error', () => undefined);
  const closed = new Promise<void>((resolve) => {
    socket.on('close', () => resolve());
  });
  take(head);
  socket.on('data', take);
  return {
    heard,
    next(wanted) {
      const already = heard.find(wanted);
      if (already !== undefined) return Promise.resolve(already);
      return new Promise((resolve, reject) => {
        const hear = (message: Record<string, unknown>): void => {
          if (!wanted(message)) return;
          clearTimeout(timer);
          waiting.delete(hear);
          resolve(message);
        };
        const timer = setTimeout(() => {
          waiting.delete(hear);
          reject(new Error(`not heard within 2 s, only: ${JSON.stringify(heard)}`));
        }, 2_000);
        waiting.add(hear);
      });
    },
    say: (message) => {
      socket.write(frame(TEXT, Buffer.from(JSON.stringify(message))));
    },
    raw: (one) => {
      socket.write(one);
    },
    closed,
    end: () => {
      socket.destroy();
    },
  };
}

/** `headers` holds `host`, and `origin` and `cookie` where the test wants them. */
export function openLive(
  port: number,
  path: string,
  headers: Record<string, string>,
): Promise<LiveClient | { status: number }> {
  return new Promise((resolve, reject) => {
    const asked = request({
      host: '127.0.0.1',
      port,
      path,
      agent: false,
      headers: {
        connection: 'Upgrade',
        upgrade: 'websocket',
        'sec-websocket-version': '13',
        'sec-websocket-key': randomBytes(16).toString('base64'),
        ...headers,
      },
    });
    asked.on('upgrade', (_answer, socket, head) => resolve(clientOver(socket, head)));
    asked.on('response', (answer) => {
      answer.resume();
      resolve({ status: answer.statusCode ?? 0 });
    });
    asked.on('error', reject);
    asked.end();
  });
}
