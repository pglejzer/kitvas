// The room: who is connected, what the host shows, and each person's pointer and selection. A
// connection that opens hears the whole present state, so one that was away catches up the same way.

import type { LiveSocket } from '../../../shared/deps/ws.ts';
import { KitvasError } from '../../../shared/errors/errors.ts';
import {
  AWAY_MS,
  type GuestMessage,
  type HostMessage,
  type Person,
  type RoomMessage,
  type Show,
  type Shown,
} from '../../../shared/values/share.ts';
import type { SharedDraft } from '../shared-draft.ts';
import { createLimit, createOutbox } from './limits.ts';
import { guestMessage, hostMessage } from './messages.ts';

/** The host's id among the people. */
export const HOST = 'host';

/** Messages of a connection that are not understood before it is closed. */
const MAX_BROKEN = 3;

/** A pointer or a selection. */
type Move = Exclude<GuestMessage | HostMessage, { type: 'comment' | 'show' | 'name' | 'scroll' }>;

/** A name is a comment's kind: it writes their comments' file and is told to everybody. */
const KINDS = { pointer: 'pointer', select: 'other', comment: 'comment', name: 'comment' } as const;

type Line = {
  who: string;
  socket: LiveSocket;
  /** When it last said anything, an answer to a ping too. */
  heard: number;
  broken: number;
  mayPass: ReturnType<typeof createLimit>;
  tell(kind: string, message: RoomMessage): void;
};

export type Room = {
  shown(): Shown;
  /** The connections of one person that are open. */
  count(who: string): number;
  enter(who: string, socket: LiveSocket): void;
  /** Tells everybody who is in. */
  tellPeople(): void;
  /** Tells every guest the one comment that changed. */
  tellComment(id: string): void;
  /** Tells every guest the whole list. */
  tellComments(): void;
  /** Gives a guest the name they picked, unless it is somebody else's. */
  call(who: string, name: string): void;
  build(version: number, script?: string): void;
  things(version: number): void;
  rename(host: string): void;
  ping(): void;
  /** Ends every connection that has been silent for too long. */
  look(): void;
  /** Ends one person's connections: their access is over. */
  end(who: string): void;
  close(): void;
};

export function createRoom(deps: {
  draft: SharedDraft;
  show: Show;
  host: string;
  now(): number;
  /** Every guest, invited or joined; `seat` is `null` until they join. */
  guests(): readonly {
    id: string;
    name: string;
    called: string;
    tone: number;
    seat: object | null;
  }[];
  /** Somebody came or went. */
  changed(): void;
  /** Runs what a message set off; what it throws ends there. */
  safely(run: () => void): void;
}): Room {
  const { draft, now } = deps;
  const lines = new Set<Line>();
  /** The last pointer and selection of each person and the host's scroll, by the kind told. */
  const moves = new Map<string, RoomMessage>();
  /** One count a person, over all their connections. */
  const limits = new Map<string, ReturnType<typeof createLimit>>();
  const limitOf = (who: string): ReturnType<typeof createLimit> => {
    const limit = limits.get(who) ?? createLimit(now);
    limits.set(who, limit);
    return limit;
  };
  let host = deps.host;
  let builds = 0;
  /** What the host asked for while it was not built; tried again at the next build. */
  let wish: Show | undefined;

  const label = draft.stateLabel(deps.show);
  if (label === null) {
    throw new KitvasError('SHARE_NOT_BUILT', { version: deps.show.version, slug: draft.title });
  }
  let shown: Shown = { ...deps.show, stateLabel: label, build: builds };
  const readBoard = () => ({
    things: draft.things(shown.version),
    links: draft.links(shown.version),
  });
  let board = readBoard();

  const tellAll = (kind: string, message: RoomMessage, but?: Line): void => {
    for (const line of lines) if (line !== but) line.tell(kind, message);
  };
  const tellShown = (): void => {
    board = readBoard();
    tellAll('shown', { type: 'shown', shown, ...board });
  };
  /** Guests alone: the host's page reads the comments through the studio. */
  const tellGuests = (to: Iterable<Line>, tell: (line: Line) => void): void => {
    for (const line of to) if (line.who !== HOST) tell(line);
  };
  /** The whole list, read once for all of `to`. */
  const tellComments = (to: Iterable<Line> = lines): void => {
    const view = draft.comments.view(shown.version);
    tellGuests(to, (line) => line.tell('comments', { type: 'comments', comments: view(line.who) }));
  };

  const count = (who: string): number => [...lines].filter((line) => line.who === who).length;
  const joined = () => deps.guests().filter((guest) => guest.seat !== null);
  const people = (): Person[] =>
    [{ id: HOST, called: host, tone: 0 }, ...joined()].map(({ id, called, tone }) => ({
      id,
      name: called,
      tone,
      state: count(id) > 0 ? 'here' : 'away',
    }));
  const peopleMessage = (): RoomMessage => ({ type: 'people', people: people() });

  const call = (who: string, name: string): void => {
    const guest = deps.guests().find((one) => one.id === who);
    if (guest === undefined) return;
    // Somebody invited and not in yet too: their name would sign what another one writes.
    const theirs = deps
      .guests()
      .filter((one) => one !== guest)
      .flatMap((one) => [one.name, one.called]);
    const wanted = name.toLowerCase();
    // The word the room began with stays the host's: a guest under it would read as the host.
    if ([deps.host, host, ...theirs].some((one) => one.toLowerCase() === wanted)) {
      // The one who asked hears the list again: their name in it says how it went.
      for (const line of lines) if (line.who === who) line.tell('people', peopleMessage());
      return;
    }
    guest.called = name;
    draft.comments.call(who, name);
    deps.changed();
  };

  /** Whether `ask` is shown now. `script`: the one of its newest build, when that is known. */
  const present = (ask: Show, script?: string): boolean => {
    const stateLabel = draft.stateLabel(ask);
    wish = stateLabel === null ? ask : undefined;
    if (stateLabel === null) return false;
    const stays = ask.version === shown.version;
    const newest = script ?? (stays ? shown.script : undefined);
    shown = {
      ...ask,
      stateLabel,
      // Another version's page is loaded anew anyway, so it takes the count of every build so far.
      build: stays ? shown.build : builds,
      ...(newest === undefined ? {} : { script: newest }),
    };
    tellShown();
    if (!stays) tellComments();
    return true;
  };

  /** Off the list; the last connection of a person takes their pointer and selection along. */
  const leave = (line: Line): void => {
    if (!lines.delete(line)) return;
    const { who } = line;
    if (count(who) === 0) {
      if (moves.delete(`pointer ${who}`)) {
        tellAll(`pointer ${who}`, { type: 'pointer', who, at: null });
      }
      if (moves.delete(`select ${who}`)) {
        tellAll(`select ${who}`, { type: 'select', who, element: null });
      }
    }
    deps.changed();
  };
  const hangUp = (line: Line, why: 'over' | 'access'): void => {
    const ended: RoomMessage = { type: 'ended', why };
    // Past the outbox: nothing that waits goes out before it.
    line.socket.send(JSON.stringify(ended), () => undefined);
    line.socket.close();
  };

  const move = (line: Line, said: Move): void => {
    if (said.type === 'pointer' && said.at?.on === 'thing') {
      const { name } = said.at;
      if (!board.things.some((thing) => thing.name === name)) return;
    }
    const kind = `${said.type} ${line.who}`;
    const told: RoomMessage = { ...said, who: line.who };
    // A tap shows for a moment, so nobody who comes later hears of it.
    const over = said.type === 'pointer' ? said.at === null || said.tap : said.element === null;
    if (over) moves.delete(kind);
    else moves.set(kind, told);
    tellAll(kind, told, line);
  };

  const hear = (line: Line, text: string | null): void => {
    const said = text === null ? null : line.who === HOST ? hostMessage(text) : guestMessage(text);
    if (said === null) {
      line.broken += 1;
      if (line.broken < MAX_BROKEN) return;
      line.socket.close();
      leave(line);
      return;
    }
    // Only the host's own page can say these, and the last of a quick row must arrive.
    if (said.type === 'show') {
      present(said.show);
      return;
    }
    if (said.type === 'scroll') {
      moves.set('scroll', said);
      tellGuests(lines, (guest) => guest.tell('scroll', said));
      return;
    }
    if (!line.mayPass(KINDS[said.type])) return;
    if (said.type === 'name') {
      call(line.who, said.name);
      return;
    }
    if (said.type !== 'comment') {
      move(line, said);
      return;
    }
    const guest = joined().find((one) => one.id === line.who);
    if (guest === undefined) return;
    const { id, called, tone } = guest;
    draft.comments.act({ id, name: called, tone, host: false }, said.act, shown.version);
  };

  return {
    shown: () => shown,
    count,
    enter(who, socket) {
      // Each entry reads the draft and its comments and tells everybody.
      const mayPass = limitOf(who);
      if (!mayPass('enter')) {
        socket.terminate();
        return;
      }
      const line: Line = {
        who,
        socket,
        heard: now(),
        broken: 0,
        mayPass,
        tell: createOutbox((text, done) => socket.send(text, done)),
      };
      lines.add(line);
      socket.on('close', () => leave(line));
      socket.on('pong', () => {
        line.heard = now();
      });
      socket.on('message', (data, isBinary) => {
        line.heard = now();
        // A connection told to close may still say something on its way out.
        if (!lines.has(line)) return;
        // Off the list at once, so the rest of a block already received costs nothing.
        if (!line.mayPass('all')) {
          line.socket.terminate();
          leave(line);
          return;
        }
        deps.safely(() => hear(line, isBinary ? null : data.toString('utf8')));
      });
      line.tell('hello', { type: 'hello', you: who });
      deps.changed();
      line.tell('shown', { type: 'shown', shown, ...board });
      tellComments([line]);
      for (const [kind, message] of moves) {
        // The scroll is the host's own: their other page does not hear it.
        if (kind !== 'scroll' || who !== HOST) line.tell(kind, message);
      }
    },
    tellPeople: () => tellAll('people', peopleMessage()),
    tellComments: () => tellComments(),
    call,
    tellComment(id) {
      const view = draft.comments.view(shown.version);
      tellGuests(lines, (line) => {
        const [comment = null] = view(line.who, id);
        line.tell(`comment ${id}`, { type: 'comment', id, comment });
      });
    },
    build(version, script) {
      builds += 1;
      const own = version === shown.version;
      if (own) {
        const { script: _older, ...rest } = shown;
        shown = { ...rest, build: builds, ...(script === undefined ? {} : { script }) };
      }
      const granted =
        wish !== undefined && present(wish, wish.version === version ? script : undefined);
      if (!own) return;
      if (!granted) tellShown();
      // The build may have taken a comment's element away.
      tellComments();
    },
    things(version) {
      if (version === shown.version) tellShown();
    },
    rename(name) {
      host = name;
    },
    ping() {
      for (const line of lines) line.socket.ping();
    },
    look() {
      // A browser answers a ping of a hidden tab too, so a silent line leads nowhere any more.
      for (const line of [...lines]) {
        if (now() - line.heard < AWAY_MS) continue;
        line.socket.terminate();
        leave(line);
      }
    },
    end(who) {
      for (const line of [...lines].filter((one) => one.who === who)) {
        hangUp(line, 'access');
        leave(line);
      }
    },
    close() {
      for (const line of lines) hangUp(line, 'over');
      lines.clear();
    },
  };
}
