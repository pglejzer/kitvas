// The door: the one server a tunnel leads to, there only while the host shares a draft.

import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import type { GuestPass, GuestView, Show } from '../../shared/values/share.ts';
import { closeServer, createLimitedServer, listenLoopback } from '../http/listen.ts';
import { createPasses, type Guest, isBlocked, type Pass } from './passes.ts';
import { createRoom, HOST } from './room/room.ts';
import { askedOf, serveGuests, sessionOf } from './serve.ts';
import type { SharedDraft } from './shared-draft.ts';
import { guardSocket, loadSockets, refuse } from './socket.ts';

/** cloudflared keeps an idle line for 90 s; one the door closed first would lose a request. */
const KEEP_ALIVE_MS = 120_000;
const PING_MS = 15_000;
const LOOK_MS = 5_000;

/** Tabs and devices of one guest at a time. */
const MAX_LINES = 4;

export type Door = {
  port: number;
  /** The tunnel's name, once known; before it every request is a bare 404. */
  named(name: string): void;
  guests: {
    list(): GuestView[];
    add(name: string): GuestPass;
    /** A new link and code; the guest's old link, session, key and connections are dead. */
    renew(id: string): GuestPass;
    end(id: string): void;
    /** Someone joined, went away or came back, or a link closed. */
    onChange(listener: () => void): void;
  };
  /** A build of `version` worked; guests hear it only of the version shown. */
  build(version: number, script?: string): void;
  /** The board of `version` changed; guests hear it only of the version shown. */
  things(version: number): void;
  /** The host's name for guests. */
  rename(host: string): void;
  /** The host's page joins the room: an upgrade the studio's own server has checked. */
  host(request: IncomingMessage, socket: Duplex, head: Buffer): void;
  close(): Promise<void>;
};

export async function openDoor(deps: {
  draft: SharedDraft;
  show: Show;
  host: string;
  now(): number;
  log(line: string): void;
}): Promise<Door> {
  const openSocket = await loadSockets();
  const listeners: (() => void)[] = [];
  let name: string | undefined;

  /** A throw in a socket's listener would end the studio. */
  const safely = (run: () => void): void => {
    try {
      run();
    } catch {
      deps.log('Sharing: something in the room failed, and the sharing goes on.');
    }
  };
  const changed = (): void =>
    safely(() => {
      room.tellPeople();
      for (const listener of listeners) listener();
    });

  const passes = createPasses(changed);
  const room = createRoom({
    ...deps,
    guests: passes.guests,
    changed,
    safely,
  });

  const stateOf = (guest: Guest): GuestView['state'] => {
    if (guest.seat !== null) return room.count(guest.id) > 0 ? 'here' : 'away';
    return isBlocked(guest) ? 'blocked' : 'waiting';
  };
  const passOf = ({ id, secret, code }: Pass): GuestPass => ({
    id,
    link: `https://${name}/j/${secret}`,
    code,
  });

  /** Who may connect: a guest from the door's own page, with room for one more connection. */
  const guestOf = (request: IncomingMessage): Guest | undefined => {
    const asked = askedOf(request, name);
    if (asked?.path !== '/live' || request.method !== 'GET') return undefined;
    if (request.headers.origin !== `https://${name}`) return undefined;
    const guest = passes.bySession(sessionOf(request));
    return guest !== undefined && room.count(guest.id) < MAX_LINES ? guest : undefined;
  };
  const enter = (who: string, request: IncomingMessage, socket: Duplex, head: Buffer): void =>
    safely(() => openSocket(request, socket, head, (live) => room.enter(who, live)));

  const server = createLimitedServer();
  server.keepAliveTimeout = KEEP_ALIVE_MS;
  server.on(
    'request',
    serveGuests({
      draft: deps.draft,
      passes,
      shown: room.shown,
      call: (who, picked) => safely(() => room.call(who, picked)),
      name: () => name,
      log: deps.log,
    }),
  );
  server.on('upgrade', (request, socket, head) => {
    guardSocket(socket);
    const guest = guestOf(request);
    if (guest === undefined) refuse(socket);
    else enter(guest.id, request, socket, head);
  });
  // Rule 3: node's own answer would say what was wrong.
  server.on('clientError', (_error, socket) => refuse(socket));
  const port = await listenLoopback(server, 0);
  const deaf = deps.draft.comments.onChange((id) =>
    safely(() => {
      if (id === undefined) room.tellComments();
      else room.tellComment(id);
    }),
  );
  const beats = [setInterval(room.ping, PING_MS), setInterval(room.look, LOOK_MS)];

  return {
    port,
    named(given) {
      name = given;
    },
    guests: {
      list: () =>
        passes.guests().map((guest) => ({
          id: guest.id,
          name: guest.name,
          tone: guest.tone,
          state: stateOf(guest),
        })),
      add: (guest) => passOf(passes.add(guest)),
      renew(id) {
        const pass = passOf(passes.renew(id));
        room.end(id);
        room.tellPeople();
        return pass;
      },
      end(id) {
        passes.end(id);
        room.end(id);
        room.tellPeople();
      },
      onChange(listener) {
        listeners.push(listener);
      },
    },
    build: room.build,
    things: room.things,
    rename(host) {
      room.rename(host);
      safely(() => deps.draft.comments.call(HOST, host));
      room.tellPeople();
    },
    host(request, socket, head) {
      guardSocket(socket);
      enter(HOST, request, socket, head);
    },
    async close() {
      // From here on every request is a stranger's, one on a line that is still open too.
      name = undefined;
      deaf();
      for (const beat of beats) clearInterval(beat);
      room.close();
      await closeServer(server);
    },
  };
}
