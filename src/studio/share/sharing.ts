// Sharing one draft with a link: starts and ends the door and its tunnel, and tells the room what
// the studio does to that draft. One sharing at a time, for one draft, from start to end.

import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { loadDraft } from '../../drafts/index.ts';
import { KitvasError } from '../../shared/index.ts';
import {
  ALONE_MINUTES,
  type GuestPass,
  MAX_GUESTS,
  type SharingView,
  type Show,
  type ToolView,
} from '../../shared/values/share.ts';
import { BuildEventSchema, SourceEventSchema } from '../api/edit/edit-schemas.ts';
import { DraftsEventSchema } from '../api/trash/trash-schemas.ts';
import { type Door, openDoor } from '../door/door.ts';
import type { EventType } from '../events/event-hub.ts';
import type { IdleClock } from '../server/idle-stop.ts';
import { type OneDraft, type OneDraftDeps, oneDraft } from './one-draft.ts';
import type { Tunnel, TunnelTool } from './tunnel/open.ts';

const ALONE_MS = ALONE_MINUTES * 60_000;

/** How often the draft is looked for: the CLI, or a hand, deletes one without an event. */
const LOOK_MS = 15_000;

export type Sharing = {
  tool(): Promise<ToolView>;
  view(): SharingView;
  start(slug: string, show: Show): Promise<SharingView>;
  /** Whether a sharing was on. */
  stop(): Promise<boolean>;
  rename(host: string): SharingView;
  /** The host's name for guests, with a sharing and without one. */
  hostName(): string;
  addGuest(name: string): GuestPass;
  newLink(id: string): GuestPass;
  endGuest(id: string): SharingView;
  /**
   * Every event the studio publishes: builds and boards of the shared draft go to the room, its
   * deletion ends the sharing.
   */
  hear(type: EventType, data: unknown): void;
  /** The host's page connects: `server/live-upgrade.ts` made the checks, the open door takes it. */
  connect(request: IncomingMessage, socket: Duplex, head: Buffer): void;
  close(): Promise<void>;
};

export type SharingDeps = OneDraftDeps & {
  tunnel: TunnelTool | undefined;
  clock: IdleClock;
  /** The studio pages open now. */
  pages(): number;
  /** The sharing changed: the `sharing` event. */
  publish(view: SharingView): void;
  /** Keeps the studio from stopping by itself until the way back is called. */
  hold(): () => void;
  log(line: string): void;
  onError(error: unknown): void;
};

/** Why a sharing ended: the last part of its line in the log. */
type Why = 'stopped' | 'closed' | 'dropped' | 'deleted' | 'alone';

/** The sharing that is on. */
type Round = {
  slug: string;
  since: string;
  draft: OneDraft;
  door: Door;
  tunnel: Tunnel;
  /** Its address works for a guest. */
  ready: boolean;
  release(): void;
  cancelLook(): void;
  /** Set once it is ending, so whatever ends it too waits for the same end. */
  ending?: Promise<void>;
};

export function createSharing(deps: SharingDeps): Sharing {
  const { t, clock } = deps;
  let on: Round | undefined;
  /** The start under way. One that finds another here, or none, was stopped meanwhile. */
  let opening: { title: string } | undefined;
  let closed = false;
  let host = t('studio.share.panel.hostName');

  const view = (): SharingView =>
    on === undefined
      ? { on: false }
      : {
          on: true,
          slug: on.slug,
          title: on.draft.title,
          since: on.since,
          ready: on.ready,
          host,
          guests: on.door.guests.list(),
        };

  /** The end of a sharing is told once, when it is over; its guests going away is no news then. */
  const tell = (): void => {
    if (on && !on.ending) deps.publish(view());
  };

  /** The sharing a guest may be let into. */
  function current(): Round {
    if (on === undefined || on.ending) throw new KitvasError('SHARE_OFF');
    return on;
  }

  function end(round: Round, why: Why): Promise<void> {
    // A turn later, so `ending` is set before the door tells that its guests went away.
    round.ending ??= Promise.resolve().then(async () => {
      round.cancelLook();
      await round.door.close();
      await round.tunnel.close();
      on = undefined;
      round.release();
      deps.log(t(`studio.log.share.${why}`, { minutes: ALONE_MINUTES }));
      deps.publish(view());
    });
    return round.ending;
  }

  /** An end nobody waits for. */
  const endNow = (round: Round, why: Why): void => {
    end(round, why).catch(deps.onError);
  };

  function watch(round: Round): void {
    let seen = clock.now();
    const look = (): void => {
      if (deps.pages() > 0) seen = clock.now();
      if (!round.draft.there()) endNow(round, 'deleted');
      else if (clock.now() - seen >= ALONE_MS) endNow(round, 'alone');
      else round.cancelLook = clock.after(LOOK_MS, look);
    };
    round.cancelLook = clock.after(LOOK_MS, look);
  }

  async function start(slug: string, show: Show): Promise<SharingView> {
    if (closed) throw new KitvasError('SHARE_OFF');
    const other = on?.draft ?? opening;
    if (other) throw new KitvasError('SHARE_ON', { title: other.title });
    if (!deps.tunnel) throw new KitvasError('SHARE_TOOL_MISSING');
    const mine = { title: loadDraft(deps.drafts, slug).title };
    opening = mine;
    let door: Door | undefined;
    let tunnel: Tunnel | undefined;
    try {
      const draft = await oneDraft(deps, slug);
      if (draft.stateLabel(show) === null) {
        throw new KitvasError('SHARE_NOT_BUILT', { slug, version: show.version });
      }
      const word = t('studio.share.panel.hostName');
      door = await openDoor({ draft, show, host: word, now: clock.now, log: deps.log });
      tunnel = await deps.tunnel.open(door.port);
      if (opening !== mine || !draft.there()) throw new KitvasError('SHARE_OFF');
      // The room began with the plain word, which so stays out of a guest's reach. The name the
      // host gave goes in here, before a guest can come.
      door.rename(host);
      door.named(tunnel.name);
      const round: Round = {
        slug,
        since: new Date(clock.now()).toISOString(),
        draft,
        door,
        tunnel,
        ready: false,
        release: deps.hold(),
        cancelLook: () => undefined,
      };
      on = round;
      watch(round);
      door.guests.onChange(tell);
      tunnel.ended.then(() => endNow(round, 'dropped'));
      tunnel.ready.then(() => {
        round.ready = true;
        deps.log(t('studio.log.share.ready'));
        tell();
      });
    } catch (error) {
      await door?.close();
      await tunnel?.close();
      throw error;
    } finally {
      if (opening === mine) opening = undefined;
    }
    deps.log(t('studio.log.share.on'));
    tell();
    return view();
  }

  /** Ends the sharing, and a start under way: that one closes its door and tunnel itself. */
  async function over(why: Why): Promise<boolean> {
    const was = on !== undefined || opening !== undefined;
    opening = undefined;
    if (on) await end(on, why);
    return was;
  }

  return {
    async tool() {
      if (!deps.tunnel) throw new KitvasError('SHARE_TOOL_MISSING');
      return deps.tunnel.look();
    },
    view,
    start,
    stop: () => over('stopped'),
    rename(name) {
      host = name;
      on?.door.rename(name);
      tell();
      return view();
    },
    hostName: () => host,
    addGuest(name) {
      const { guests } = current().door;
      if (guests.list().length >= MAX_GUESTS) {
        throw new KitvasError('SHARE_FULL', { max: MAX_GUESTS });
      }
      const pass = guests.add(name);
      tell();
      return pass;
    },
    newLink(id) {
      const { guests } = current().door;
      // Their access ended in another tab of the host.
      if (!guests.list().some((guest) => guest.id === id)) {
        throw new KitvasError('ROUTE_NOT_FOUND', { path: `/api/v1/share/guests/${id}/link` });
      }
      const pass = guests.renew(id);
      tell();
      return pass;
    },
    endGuest(id) {
      current().door.guests.end(id);
      tell();
      return view();
    },
    hear(type, data) {
      const round = on;
      if (round === undefined || round.ending) return;
      try {
        if (type === 'build') {
          const build = BuildEventSchema.parse(data);
          if (build.slug !== round.slug || build.state !== 'succeeded') return;
          round.draft.built();
          round.door.build(build.version, build.script);
        } else if (type === 'source') {
          const source = SourceEventSchema.parse(data);
          if (source.slug === round.slug && source.board !== undefined) {
            round.door.things(source.version);
          }
        } else if (type === 'drafts') {
          const { slug, change } = DraftsEventSchema.parse(data);
          if (slug === round.slug && change === 'deleted') endNow(round, 'deleted');
        }
      } catch (error) {
        // Heard inside the studio's own publish: a throw would end the build or edit that told it.
        deps.onError(error);
      }
    },
    connect(request, socket, head) {
      if (on && !on.ending) on.door.host(request, socket, head);
      else socket.destroy();
    },
    async close() {
      closed = true;
      await over('closed');
    },
  };
}
