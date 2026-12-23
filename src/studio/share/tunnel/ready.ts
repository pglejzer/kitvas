// When a new tunnel's name works for a guest: first Cloudflare's own name servers know it, then its
// edge passes a request on. The person's resolver is not asked for the name before that: it would
// keep "no such name".

import { Resolver, resolve4, resolveNs } from 'node:dns/promises';
import { request } from 'node:https';
import { setTimeout as sleep } from 'node:timers/promises';

const ZONE = 'trycloudflare.com';
/** What the edge answers until it knows the tunnel. */
const UNKNOWN_TO_EDGE = 530;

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
    await sleep(250, undefined, { signal });
  }
}

/** The edge's status for `name`, asked at the zone's own address; `undefined` without an answer. */
function edgeStatus(name: string, signal: AbortSignal): Promise<number | undefined> {
  return new Promise((resolve) => {
    const asked = request(
      { host: ZONE, servername: name, path: '/', headers: { host: name }, agent: false, signal },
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
  for (;;) {
    const status = await edgeStatus(name, signal);
    if (status !== undefined && status !== UNKNOWN_TO_EDGE) return;
    await sleep(500, undefined, { signal });
  }
}

export async function tunnelReady(name: string, signal: AbortSignal): Promise<void> {
  await zoneKnows(name, signal);
  await edgePasses(name, signal);
}
