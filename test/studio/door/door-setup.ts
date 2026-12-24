// An open door over a made-up draft, and the steps of a guest: join, ask for a file, connect.

import assert from 'node:assert/strict';
import type { CommentAct, GuestPass, Show } from '../../../src/shared/values/share.ts';
import { type Door, openDoor } from '../../../src/studio/door/door.ts';
import type { DoorFile, SharedDraft } from '../../../src/studio/door/shared-draft.ts';
import { fakeClock } from '../../helpers/studio/fake-clock.ts';
import { type LiveClient, openLive } from '../../helpers/studio/live-client.ts';
import { type Answer, type CallInput, call } from '../../helpers/studio/studio.ts';

export const NAME = 'quiet-test-door.trycloudflare.com';
export const ORIGIN = `https://${NAME}`;

export const SHOW: Show = {
  version: 3,
  state: 'default',
  choice: { theme: 'dark' },
  width: 1280,
  cards: 1,
};

const FILES = new Map<string, DoorFile>([
  ['html/index.html', { body: '<!doctype html><title>Shop</title>', type: 'text/html' }],
  ['js/index.js', { body: Buffer.from('packed'), type: 'text/javascript', packed: true }],
  ['css/index.css', { body: 'body { margin: 0; }', type: 'text/css; charset=utf-8' }],
  ['img/shop.png', { body: Buffer.from('png'), type: 'image/png' }],
  // There by name, so a door that asked for them would hand them out.
  ['shots/card.webp', { body: 'secret shot', type: 'image/webp' }],
  ['context/brief.md', { body: 'secret brief', type: 'text/plain' }],
]);

type Did = { who: Parameters<SharedDraft['comments']['act']>[0]; act: CommentAct; version: number };

/** A draft with versions 1 to 3 built, that keeps what the door did to it. */
export function fakeDraft() {
  const acts: Did[] = [];
  const asked: string[] = [];
  const built = new Set([1, 2, 3]);
  const listeners = new Set<(id?: string) => void>();
  /** Each new name put on a person's comments. */
  const renamed: [string, string][] = [];
  /** The ids of the comments there are, each of them Anna's, and each reading of them. */
  const comments = new Set<string>();
  const reads: number[] = [];
  const draft: SharedDraft = {
    title: 'Shop',
    stateLabel: (ask) => (built.has(ask.version) ? `State ${ask.state}` : null),
    file(version, name, query) {
      asked.push(`${version} ${name}?${query}`);
      if (name === 'js/broken.js') return Promise.reject(new Error('C:/private/broken.js'));
      return Promise.resolve(FILES.get(name) ?? null);
    },
    things: (version) => [{ name: `Card${version}`, box: 300, card: 1280, x: 10, y: 20 }],
    links: () => ['sections/Hero:section/Link'],
    // A page that says all it was given, for the tests to read.
    guestPage: (input) => JSON.stringify(input),
    joinPage: (input) => JSON.stringify(input),
    asset: (name) =>
      Promise.resolve(
        name === 'guest.js' || name === 'fonts/one.woff2'
          ? { body: name, type: 'text/javascript' }
          : null,
      ),
    comments: {
      view(version) {
        reads.push(version);
        return (who, id) =>
          [...comments]
            .filter((one) => id === undefined || one === id)
            .map((one) => ({
              id: one,
              by: 'Anna',
              tone: 1,
              mine: who === 'anna',
              at: '2026-01-01T00:00:00.000Z',
              text: 'x',
              edited: false,
              element: null,
              gone: false,
              done: false,
              thumbs: { count: 0, mine: false },
              replies: [],
            }));
      },
      act(who, act, version) {
        acts.push({ who, act, version });
        return true;
      },
      call(who, name) {
        renamed.push([who, name]);
      },
      onChange(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
  };
  return { draft, acts, asked, built, listeners, comments, reads, renamed };
}

/** Every log line of the test file so far, whichever door wrote it. */
export const logged: string[] = [];
/** Every link's secret, code, cookie and key the test file has seen. */
export const secrets = new Set<string>();

export type Seat = { id: string; cookie: string; key: string };

export async function openTestDoor() {
  const clock = fakeClock(1_000_000);
  const fake = fakeDraft();
  const door = await openDoor({
    draft: fake.draft,
    show: SHOW,
    host: 'Nina',
    now: clock.now,
    log: (line) => logged.push(line),
  });
  door.named(NAME);
  const ask = (input: CallInput): Promise<Answer> =>
    call(door.port, { ...input, headers: { host: NAME, ...input.headers } });
  const invite = (name = 'Anna'): GuestPass => {
    const pass = door.guests.add(name);
    secrets.add(secretOf(pass)).add(pass.code);
    return pass;
  };
  return { door, clock, ...fake, ask, invite };
}

export type TestDoor = Awaited<ReturnType<typeof openTestDoor>>;

export const secretOf = (pass: GuestPass): string => pass.link.split('/').at(-1) ?? '';

/** The request the join page makes; `over` changes a header, or leaves one out with `undefined`. */
export function joinWith(
  test: TestDoor,
  body: unknown,
  over: Record<string, string | undefined> = {},
): Promise<Answer> {
  const headers: Record<string, string> = {};
  const all = { origin: ORIGIN, 'content-type': 'application/json', ...over };
  for (const [name, value] of Object.entries(all)) if (value !== undefined) headers[name] = value;
  return test.ask({ method: 'POST', path: '/join', headers, body: JSON.stringify(body) });
}

/** `pass` used up: the guest's cookie, and the key their page was given. `name`: what they pick. */
export async function sit(test: TestDoor, pass: GuestPass, name = ''): Promise<Seat> {
  const joined = await joinWith(test, { secret: secretOf(pass), code: pass.code, name });
  assert.equal(joined.status, 204);
  const [header] = joined.headers['set-cookie'] ?? [];
  const cookie = header?.split(';')[0] ?? '';
  const page = await test.ask({ path: '/', headers: { cookie } });
  assert.equal(page.status, 200);
  const { key } = JSON.parse(page.text) as { key: string };
  secrets.add(cookie.replace('__Host-s=', '')).add(key);
  return { id: pass.id, cookie, key };
}

export const connect = (door: Door, cookie: string): Promise<LiveClient | { status: number }> =>
  openLive(door.port, '/live', { host: NAME, origin: ORIGIN, cookie });

/** A guest's connection that has heard the whole present state. */
export async function live(door: Door, cookie: string): Promise<LiveClient> {
  const client = await connect(door, cookie);
  if ('status' in client) throw new Error(`refused with ${client.status}`);
  await client.next((message) => message.type === 'comments');
  return client;
}

export const fileAt = (key: string, rest: string): string => `/f/${key}/${rest}`;
