// When a new tunnel's name works for a guest: first Cloudflare's own name servers know it, then its
// edge passes several requests in a row on. The person's resolver is not asked for the name before
// that: it would keep "no such name".

import { Resolver, resolve4, resolveNs } from 'node:dns/promises';
import { request } from 'node:https';
import { setTimeout as sleep } from 'node:timers/promises';

const ZONE = 'trycloudflare.com';
/** What the edge answers until it knows the tunnel. */
const UNKNOWN_TO_EDGE = 530;
/** Cloudflare may take many minutes to turn a name on, so it is asked no more often than this. */
const ASK_MS = 1_000;
/**
 * The edge's servers learn of a tunnel one after another, so one pass does not mean that the next
 * request passes.
 */
const PASSES_IN_A_ROW = 5;
/** How long one request has, the making of its connection included. */
const ANSWER_MS = 5_000;
/**
 * After this many requests in a row with no answer at all, one to six minutes, the wait ends as
 * after the passes: nothing here reaches the edge, so this computer cannot tell when the name works,
 * and the host is not kept waiting.
 */
const SILENT_IN_A_ROW = 60;

const notYet = (error: unknown): boolean =>
  error instanceof Error &&
  'code' in error &&
  (error.code === 'ENOTFOUND' || error.code === 'ENODATA');

/** Where name servers cannot be asked (port 53 closed), this is skipped and the edge decides. */
async function zoneKnows(name: string, signal: AbortSignal): Promise<void> {
  const zone = new Resolver({ timeout: 1000, tries: 1 });
  try {
    const servers = await resolveNs(ZONE);
    zone.setServers((await Promise.all(servers.map((server) => resolve4(server)))).flat());
  } catch {
    return;
  }
  for (;;) {
    try {
      await zone.resolve4(name);
      return;
    } catch (error) {
      if (!notYet(error)) return;
    }
    await sleep(ASK_MS, undefined, { signal });
  }
}

/** The edge's status for `name`, asked at the zone's own address; `undefined` without an answer. */
function edgeStatus(name: string, signal: AbortSignal): Promise<number | undefined> {
  return new Promise((resolve) => {
    const asked = request(
      {
        host: ZONE,
        servername: name,
        path: '/',
        headers: { host: name },
        agent: false,
        // The request's own `timeout` would start only once the connection is made.
        signal: AbortSignal.any([signal, AbortSignal.timeout(ANSWER_MS)]),
      },
      (answer) => {
        answer.resume();
        resolve(answer.statusCode);
      },
    );
    asked.on('error', () => resolve(undefined));
    asked.end();
  });
}

async function edgePasses(name: string, signal: AbortSignal): Promise<void> {
  let passes = 0;
  let silent = 0;
  for (;;) {
    const status = await edgeStatus(name, signal);
    passes = status !== undefined && status !== UNKNOWN_TO_EDGE ? passes + 1 : 0;
    silent = status === undefined ? silent + 1 : 0;
    if (passes === PASSES_IN_A_ROW || silent === SILENT_IN_A_ROW) return;
    await sleep(ASK_MS, undefined, { signal });
  }
}

export async function tunnelReady(name: string, signal: AbortSignal): Promise<void> {
  await zoneKnows(name, signal);
  await edgePasses(name, signal);
}
