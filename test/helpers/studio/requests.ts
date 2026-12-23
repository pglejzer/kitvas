// A studio's request service on a fake clock, a new request, and the fields a stored one has empty.

import type { DraftStore } from '../../../src/drafts/index.ts';
import type { NewRequest } from '../../../src/studio/api/requests/request-schemas.ts';
import type { EventHub, EventType } from '../../../src/studio/events/event-hub.ts';
import { createInbox, type Inbox } from '../../../src/studio/inbox/inbox.ts';
import type { Timers } from '../../../src/studio/requests/listening.ts';
import { createRequestService } from '../../../src/studio/requests/requests.ts';
import { NOW, shopDraft } from '../draft/drafts.ts';
import { builtinKits } from '../kit/kits.ts';
import { t } from '../translate.ts';
import { fakeClock } from './fake-clock.ts';

export const BUTTON = 'sections/Hero:section/Button';
export const SAY: NewRequest = {
  kind: 'say',
  elements: [BUTTON],
  context: { width: null, state: null, option: null },
  text: 'Make it stand out',
};

/** What a stored request holds besides its first fields, when it is no message of the talk. */
export const EMPTY_TALK = {
  ai: null,
  tab: null,
  follows: null,
  images: [],
  steps: [],
  changes: [],
  decision: null,
  by: null,
  heldBy: null,
  team: false,
  parts: [],
};

export type Heard = { type: EventType; data: unknown };

function slugOf(one: Heard): string {
  const data = one.data;
  if (one.type !== 'requests' || typeof data !== 'object' || data === null) return `${one.type}?`;
  return 'slug' in data ? String(data.slug) : '?';
}

/** A request service with no editor: nothing can be inspected, so nothing is stale. */
export function requestService(store: DraftStore = shopDraft().store, start = NOW.getTime()) {
  const clock = fakeClock(start);
  const now = () => new Date(clock.now());
  const timers: Timers = { set: (run, ms) => clock.after(ms, run) };
  const heard: Heard[] = [];
  const events: EventHub = {
    publish: (type, data) => {
      heard.push({ type, data });
    },
    open: () => undefined,
    close: () => undefined,
    count: () => 0,
  };
  const inbox: Inbox = createInbox({ now, publish: () => undefined });
  const host = { drafts: store, kits: builtinKits(), events, inbox, now, t };
  const service = createRequestService(host, timers);
  /** Slugs told by `requests` events since the last call; the `listening` events go with them. */
  const told = (): string[] =>
    heard
      .splice(0, heard.length)
      .filter((one) => one.type !== 'listening')
      .map((one) => slugOf(one));
  return { store, clock, heard, inbox, service, told };
}
