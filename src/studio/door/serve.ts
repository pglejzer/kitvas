// What the door answers over HTTP. An address is matched by letter on the path as it came, never
// decoded, joined or resolved; whatever is not on this list is the same bare 404.

import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from '../../shared/deps/zod.ts';
import type { Shown } from '../../shared/values/share.ts';
import { newNonce } from '../security/token.ts';
import { draftHeaders, EVERY, pageHeaders } from './headers.ts';
import { isBlocked, type Passes } from './passes.ts';
import { readJson } from './read-json.ts';
import { NameSchema } from './room/messages.ts';
import type { DoorFile, SharedDraft } from './shared-draft.ts';

const LINK = /^\/j\/([\w-]{43})$/;
/** The part after the version is a name in the list of the build's files; no part starts with a dot. */
const FILE = /^\/f\/([\w-]{22})\/draft\/v([1-9]\d*)\/((?:html|js|css|img)(?:\/[\w-][\w.-]*)+)$/;
const ASSET = /^\/assets\/(guest\.js|fonts\/[A-Za-z\d-][A-Za-z\d.-]*)$/;

const COOKIE = '__Host-s=';
const MAX_BODY = 1024;

const JoinSchema = z.strictObject({ secret: z.string(), code: z.string(), name: z.string() });

type Served = {
  draft: SharedDraft;
  passes: Passes;
  shown(): Shown;
  /** A guest who joined wants to be called `name`; a taken one changes nothing. */
  call(who: string, name: string): void;
  /** The tunnel's name; `undefined` before it is known and after the end. */
  name(): string | undefined;
  log(line: string): void;
};

type Reply = { status: number; headers: Record<string, string>; body?: Buffer | string };

const NOTHING: Reply = { status: 404, headers: {} };

type Asked = { name: string; path: string; query: string };

/** What is asked for, once the request names the tunnel and nobody else; `null` for any other. */
export function askedOf(request: IncomingMessage, name: string | undefined): Asked | null {
  if (name === undefined || request.headers.host !== name) return null;
  const { host, origin, cookie } = request.headersDistinct;
  if ([host, origin, cookie].some((values) => values !== undefined && values.length > 1)) {
    return null;
  }
  const [path = '', ...rest] = (request.url ?? '').split('?');
  return { name, path, query: rest.join('?') };
}

export const sessionOf = (request: IncomingMessage): string | undefined =>
  request.headers.cookie
    ?.split('; ')
    .find((pair) => pair.startsWith(COOKIE))
    ?.slice(COOKIE.length);

/** The body, or nothing for one that is too long or cut short. */
function bodyOf(request: IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BODY) resolve('');
      else chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('close', () => resolve(''));
  });
}

function page(name: string, draw: (nonce: string) => string): Reply {
  const nonce = newNonce();
  return { status: 200, headers: pageHeaders(name, nonce), body: draw(nonce) };
}

const fileReply = (file: DoorFile, headers: Record<string, string>): Reply => ({
  status: 200,
  headers: {
    ...headers,
    'content-type': file.type,
    ...(file.packed ? { 'content-encoding': 'gzip' } : {}),
  },
  body: file.body,
});

async function join(served: Served, request: IncomingMessage, name: string): Promise<Reply> {
  const site = request.headers['sec-fetch-site'];
  if (
    request.headers['content-type'] !== 'application/json' ||
    request.headers.origin !== `https://${name}` ||
    // Safari before 16.4 does not send it.
    (site !== undefined && site !== 'same-origin')
  ) {
    return NOTHING;
  }
  const asked = JoinSchema.safeParse(readJson(await bodyOf(request)));
  if (!asked.success) return NOTHING;
  const session = served.passes.join(asked.data.secret, asked.data.code);
  if (session === null) return NOTHING;
  if (session === 'wrong') return { status: 403, headers: EVERY };
  // A name that is refused changes nothing and is not told: the answer is the same.
  const picked = NameSchema.safeParse(asked.data.name);
  const guest = served.passes.bySession(session);
  if (picked.success && guest !== undefined) served.call(guest.id, picked.data);
  const cookie = `${COOKIE}${session}; Path=/; Secure; HttpOnly; SameSite=Lax`;
  return { status: 204, headers: { ...EVERY, 'set-cookie': cookie } };
}

function openLink(served: Served, request: IncomingMessage, name: string, secret: string): Reply {
  const { draft, passes } = served;
  const guest = passes.byLink(secret);
  if (guest === undefined || isBlocked(guest)) return NOTHING;
  if (guest.seat === null) {
    return page(name, (nonce) => draft.joinPage({ nonce, name: guest.called }));
  }
  // Spent: it leads home only in the browser that spent it.
  return passes.bySession(sessionOf(request)) === guest
    ? { status: 303, headers: { ...EVERY, location: '/' } }
    : NOTHING;
}

async function find(served: Served, request: IncomingMessage): Promise<Reply> {
  const { draft, passes } = served;
  const asked = askedOf(request, served.name());
  if (asked === null) return NOTHING;
  const { name, path, query } = asked;
  if (path === '/join' && request.method === 'POST') return join(served, request, name);
  if (request.method !== 'GET') return NOTHING;

  const [, secret] = LINK.exec(path) ?? [];
  if (secret !== undefined) return openLink(served, request, name, secret);

  const [, key, version, file] = FILE.exec(path) ?? [];
  if (key !== undefined && file !== undefined) {
    const shown = served.shown().version;
    if (passes.byKey(key) === undefined || version !== String(shown)) return NOTHING;
    const found = await draft.file(shown, file, new URLSearchParams(query));
    return found === null ? NOTHING : fileReply(found, draftHeaders(name, found.type));
  }

  const guest = passes.bySession(sessionOf(request));
  if (guest === undefined || guest.seat === null) return NOTHING;
  if (path === '/') {
    const input = { host: name, key: guest.seat.key, shown: served.shown(), name: guest.called };
    return page(name, (nonce) => draft.guestPage({ nonce, ...input }));
  }
  const [, asset] = ASSET.exec(path) ?? [];
  const found = asset === undefined ? null : await draft.asset(asset);
  return found === null ? NOTHING : fileReply(found, EVERY);
}

export function serveGuests(
  served: Served,
): (request: IncomingMessage, response: ServerResponse) => void {
  return (request, response) => {
    find(served, request)
      .catch(() => {
        served.log('Sharing: something a guest asked for could not be read.');
        return NOTHING;
      })
      .then(({ status, headers, body }) => {
        response.statusCode = status;
        response.setHeaders(new Map(Object.entries(headers)));
        response.end(body);
      });
  };
}
