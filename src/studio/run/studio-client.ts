// Calls a running studio from the CLI: its Host, the token and, for changes, the studio's own Origin.

import { request } from 'node:http';
import { isAlive } from './processes.ts';

/** How long a studio gets to answer a call of the CLI's own, such as its status. */
export const CALL_TIMEOUT_MS = 2_000;

export type StudioAddress = { port: number; token: string };

export type StudioCall = {
  method: 'GET' | 'POST' | 'DELETE';
  path: string;
  body?: unknown;
  timeoutMs: number;
};

export type StudioAnswer = { status: number; body: unknown };

export function callStudio(address: StudioAddress, call: StudioCall): Promise<StudioAnswer> {
  const host = `127.0.0.1:${address.port}`;
  const body = call.body === undefined ? undefined : JSON.stringify(call.body);
  const headers: Record<string, string> = { host, authorization: `Bearer ${address.token}` };
  if (call.method !== 'GET') headers.origin = `http://${host}`;
  if (body !== undefined) {
    headers['content-type'] = 'application/json';
    // Said here: Node sends no length and no chunks for a DELETE by itself, and the studio then
    // reads the body as the start of a second, broken request.
    headers['content-length'] = String(Buffer.byteLength(body));
  }
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: '127.0.0.1',
        port: address.port,
        method: call.method,
        path: call.path,
        headers,
        agent: false,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let parsed: unknown = text;
          try {
            parsed = text === '' ? undefined : JSON.parse(text);
          } catch {
            // Not JSON: the text itself.
          }
          resolve({ status: res.statusCode ?? 0, body: parsed });
        });
        res.on('error', reject);
      },
    );
    req.setTimeout(call.timeoutMs, () => {
      const late = new Error(`no answer within ${call.timeoutMs} ms`);
      req.destroy(Object.assign(late, { code: 'ETIMEDOUT' }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

/** Whether the studio of a state file runs, as `LifecycleDeps.probe` says it. */
export async function probeStudio(
  state: StudioAddress & { pid: number },
): Promise<{ answered: boolean } | undefined> {
  try {
    const answer = await callStudio(state, {
      method: 'GET',
      path: '/api/v1/status',
      timeoutMs: CALL_TIMEOUT_MS,
    });
    const body = answer.body as { name?: unknown } | undefined;
    return answer.status === 200 && body?.name === 'kitvas' ? { answered: true } : undefined;
  } catch (error) {
    // A studio that is gone refuses at once: one that says nothing in time is at work.
    const late = (error as NodeJS.ErrnoException).code === 'ETIMEDOUT';
    return late && isAlive(state.pid) ? { answered: false } : undefined;
  }
}
