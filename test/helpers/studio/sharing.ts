// A draft to share, a tunnel that is none, and the steps of a guest at the door behind it.

import assert from 'node:assert/strict';
import { request } from 'node:http';
import { connect } from 'node:net';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { createFsDraftStore } from '../../../src/drafts/adapters/fs-draft-store.ts';
import { createDraft, type DraftStore } from '../../../src/drafts/index.ts';
import type { GuestPass, Show } from '../../../src/shared/values/share.ts';
import type { StudioDeps } from '../../../src/studio/index.ts';
import type { TunnelTool } from '../../../src/studio/share/tunnel/open.ts';
import { NOW, TINY } from '../draft/drafts.ts';
import { tempDir } from '../tmp.ts';
import { fakeClock } from './fake-clock.ts';
import { type LiveClient, openLive } from './live-client.ts';
import { type Answer, call, pageCookie, studioOver, writeFakeBuild } from './studio.ts';

export const NAME = 'quiet-lake-1234.trycloudflare.com';

export const SHOW: Show = { version: 1, state: 'filled', choice: {}, width: 1280, cards: 1 };

/** A project's `shop` draft with a build, in a `.kitvas/` as a person has it. */
export function sharedShop(): { project: string; store: DraftStore } {
  const project = tempDir('kitvas-share-');
  const store = createFsDraftStore(join(project, '.kitvas', 'drafts'));
  createDraft(store, { slug: 'shop', title: 'Shop', kit: TINY, now: NOW });
  writeFakeBuild(store);
  return { project, store };
}

/** A tunnel that answers its name at once; `seen` keeps the door's port and how often it closed. */
export function quietTunnel() {
  const seen = { port: 0, closed: 0 };
  let drop: () => void = () => undefined;
  const ended = new Promise<void>((resolve) => {
    drop = resolve;
  });
  const tool: TunnelTool = {
    look: async () => ({
      found: { path: '/usr/bin/cloudflared', version: '2026.12.0' },
      system: 'linux',
      commands: [],
      downloads: 'https://downloads.example/',
    }),
    open: async (port) => {
      seen.port = port;
      return {
        name: NAME,
        ready: Promise.resolve(),
        ended,
        close: async () => {
          seen.closed += 1;
        },
      };
    },
  };
  return { tool, seen, drop: () => drop() };
}

/** Whether nothing listens on `port` any more. */
export const refused = (port: number): Promise<boolean> =>
  new Promise((resolve) => {
    const socket = connect(port, '127.0.0.1');
    socket.once('connect', () => {
      socket.destroy();
      resolve(false);
    });
    socket.once('error', () => resolve(true));
  });

export const secretOf = (pass: GuestPass): string => pass.link.split('/').at(-1) ?? '';

/** The guest of `pass` joins: their cookie, and the key their page was given. */
export async function sit(port: number, pass: GuestPass): Promise<{ cookie: string; key: string }> {
  const joined = await call(port, {
    method: 'POST',
    path: '/join',
    headers: { host: NAME, origin: `https://${NAME}`, 'content-type': 'application/json' },
    body: JSON.stringify({ secret: secretOf(pass), code: pass.code, name: '' }),
  });
  assert.equal(joined.status, 204);
  const cookie = String(joined.headers['set-cookie']).split(';')[0] ?? '';
  const page = await call(port, { path: '/', headers: { host: NAME, cookie } });
  const key = /\/f\/([\w-]{22})\/draft\//.exec(page.text)?.[1];
  assert.ok(key, 'the page names the guest key');
  return { cookie, key };
}

/** A guest's connection that has heard the whole present state. */
export async function guestLive(port: number, cookie: string): Promise<LiveClient> {
  const client = await openLive(port, '/live', { host: NAME, origin: `https://${NAME}`, cookie });
  if ('status' in client) throw new Error(`refused with ${client.status}`);
  await client.next((message) => message.type === 'comments');
  return client;
}

/** An answer of the door with its bytes as a browser reads them. */
export function doorFile(
  port: number,
  path: string,
  headers: Record<string, string> = {},
): Promise<{ status: number; headers: string; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const options = { host: '127.0.0.1', port, path, agent: false };
    const req = request({ ...options, headers: { host: NAME, ...headers } }, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('error', reject);
      res.on('end', () => {
        const bytes = Buffer.concat(chunks);
        const packed = res.headers['content-encoding'] === 'gzip';
        resolve({
          status: res.statusCode ?? 0,
          headers: JSON.stringify(res.rawHeaders),
          body: packed ? gunzipSync(bytes) : bytes,
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

/** A studio over `sharedShop` whose person has a page's cookie, with a clock the test moves. */
export async function sharingStudio(extra: Partial<StudioDeps> = {}, idleMinutes = 0) {
  const { project, store } = sharedShop();
  const tunnel = quietTunnel();
  const clock = fakeClock(NOW.getTime());
  const logs: string[] = [];
  const { studio, errors } = await studioOver(
    store,
    { idleMinutes },
    {
      project,
      tunnel: tunnel.tool,
      idleClock: clock,
      onLog: (line) => logs.push(line),
      onDenied: (line) => logs.push(line),
      ...extra,
    },
  );
  const person = { cookie: await pageCookie(studio), origin: studio.url };
  /** A request to the studio's share routes: as the person's page unless `headers` say who. */
  const ask = (
    method: string,
    path = '',
    body: unknown = {},
    headers: Record<string, string> = person,
  ): Promise<Answer> =>
    call(studio.port, {
      method,
      path: `/api/v1/share${path}`,
      headers: { ...headers, 'content-type': 'application/json' },
      ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
    });
  const start = async (): Promise<void> => {
    const started = await ask('POST', '', { slug: 'shop', show: SHOW });
    assert.equal(started.status, 200, started.text);
  };
  const invite = async (name = 'Anna'): Promise<GuestPass> => {
    const invited = await ask('POST', '/guests', { name });
    assert.equal(invited.status, 201, invited.text);
    return JSON.parse(invited.text) as GuestPass;
  };
  return { project, store, studio, errors, tunnel, clock, logs, person, ask, start, invite };
}
