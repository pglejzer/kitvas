// The editor's requests to Claude, for every draft of the studio, and the listening session
// (spec 4d, goals 1 and 9; plan 17, task A). One service per studio, shared by the request routes
// and the inbox's take (`requestsOf`). It keeps `<draft>/requests.json` around the pure rules of
// `request-rules.ts`, tells the open pages (`requests {slug}`; a new listening state also as
// `listening`, for the bar of every page), wakes a waiting take when a request comes, and puts a
// taken request back in the queue once its session has been gone for `TAKEN_TIMEOUT_MS`. A tool
// that asks through `next` (`next.ts`) is handed one message of the talk at a time, and a message
// it took fails once it is gone. Request text is the person's data: nothing here reads it as an
// instruction.

import { randomUUID } from 'node:crypto';
import { type DraftStore, latestVersion, loadDraft, lockedIdsNow } from '../../drafts/index.ts';
import { editKit, type InspectView, styleFormat } from '../../edit/index.ts';
import type { KitStore } from '../../kit/index.ts';
import { KitvasError, type Translate } from '../../shared/index.ts';
import type { EditDeps } from '../api/edit/edit-routes.ts';
import type {
  AiStep,
  Listening,
  NewRequest,
  RequestAnswer,
  RequestContext,
  Requests,
  RequestView,
  Tool,
} from '../api/requests/request-schemas.ts';
import type { EventHub } from '../events/event-hub.ts';
import type { Inbox } from '../inbox/inbox.ts';
import type { InboxRequest } from './inbox-take.ts';
import { createListening, REAL_TIMERS, type Timers } from './listening.ts';
import { createNext, handOver, type NextWait, NOTHING } from './next.ts';
import { ofPart, refuseProblems, variantProblems } from './request-checks.ts';
import { readRequests, type StoredRequest, saveRequest, writeRequests } from './request-file.ts';
import { closeNote, linkNote } from './request-note.ts';
import {
  addRequest,
  backToWaiting,
  dropRequest,
  expireTaken,
  newStored,
  nextExpiry,
  requireTaken,
  settleRequest,
  takeWaiting,
  waitsForInbox,
  withoutClosed,
  withStep,
} from './request-rules.ts';
import { type Carry, carrierFor, currentElements, viewOf } from './request-view.ts';
import { type Inspector, inspectorFor, isStale, stampsNow } from './stamps.ts';
import { type ActivityStore, createActivity } from './team/activity.ts';

export type RequestHost = {
  drafts: DraftStore;
  kits: KitStore;
  events: EventHub;
  inbox: Inbox;
  now(): Date;
  t: Translate;
  /** The editor's compiler; without it no element can be read, so nothing is stale. */
  edit?: EditDeps | undefined;
};

/**
 * The request and its elements of a `RequestContextSchema`, with the editor's own inspect answers;
 * the route adds the facts around them (`changes/context.ts`).
 */
export type ShownRequest = Pick<
  RequestContext,
  'request' | 'slug' | 'tasks' | 'format' | 'locked' | 'ops'
> & { elements: InspectView[] };

export type RequestService = {
  /** The draft's requests, newest first, and the session. */
  list(slug: string): Promise<Requests>;
  /** Whether an AI tool listens now. */
  listening(): Listening;
  /** Keeps a checked request (`request-checks.ts`); a waiting take gets it at once. */
  create(slug: string, input: NewRequest): Promise<RequestView>;
  drop(slug: string, id: string): Promise<RequestView>;
  /** Removes the draft's closed messages for good. */
  clear(slug: string): void;
  /** The request and its draft; throws `REQUEST_NOT_FOUND`. */
  locate(id: string): { slug: string; request: StoredRequest };
  /** A taken request and its elements, or those of one part, for the agent that reads it now. */
  show(id: string, part?: number): Promise<ShownRequest>;
  /** Keeps what an agent does now (not twice in a row). Throws `REQUEST_NOT_TAKEN`. */
  step(id: string, step: AiStep, part?: number): void;
  /** Keeps a taken request as `change` makes it. Throws `REQUEST_NOT_TAKEN`. */
  update(id: string, change: (request: StoredRequest) => StoredRequest): void;
  /** What the agents of each message did. */
  activity: ActivityStore;
  /** Claude's answer to a taken request: variants, a closing word or a reason. */
  settle(id: string, answer: RequestAnswer): Promise<RequestView>;
  /** Marks messages as kept or undone; the files are the caller's. */
  decided(ids: readonly string[], decision: 'kept' | 'undone'): void;
  /** A tool asks for the next message of the talk, and waits up to `ms` for one. */
  next(tool: Tool, ms: number): NextWait;
  /** A message handed to a tool that left before it had it waits again. */
  giveBack(id: string): void;
  /** Some request waits that an inbox take may have now. */
  hasWaiting(): boolean;
  /** Taken requests whose session is gone wait again, or fail. */
  sweep(): void;
  /** An inbox take of the tool named `by` began: it may wait now. */
  began(by: string): void;
  /** It ended; `give`: it ended for its caller, who is handed the requests that wait for it. */
  ended(give: boolean, by: string): InboxRequest[];
};

/** Open requests and answered variants are compared with their elements; the rest need not be. */
const comparable = (request: StoredRequest): boolean =>
  request.status === 'waiting' ||
  request.status === 'taken' ||
  (request.status === 'answered' && request.answer?.kind === 'variants');

export function createRequestService(
  host: RequestHost,
  timers: Timers = REAL_TIMERS,
): RequestService {
  let closed = false;
  let cancelExpiry: (() => void) | undefined;
  const slugs = (): string[] => host.drafts.list();
  const latestOf = (slug: string): number => latestVersion(loadDraft(host.drafts, slug));

  const activity = createActivity(() => host.now());

  /** The last tool that asked for requests. */
  let lastTool: Listening['tool'] = null;

  const next = createNext({
    now: () => host.now(),
    timers,
    handOver: (tool) => {
      if (closed) return NOTHING;
      lastTool = { name: tool.name, picksModel: tool.picksModel };
      const { changed, ...found } = handOver(host.drafts, tool, host.now());
      if (changed.length > 0) told(changed, true);
      return found;
    },
    changed: () => told([], true),
  });

  /** The one timer, for the earliest taken request to expire; none for a tool that waits. */
  const expireAt = (at: number | null): void => {
    cancelExpiry?.();
    cancelExpiry = undefined;
    if (at === null || !Number.isFinite(at) || closed) return;
    const run = (): void => {
      cancelExpiry = undefined;
      try {
        sweep();
      } catch {
        // A timer must not end the studio; the next take or read sweeps again.
      }
    };
    cancelExpiry = timers.set(run, Math.max(0, at - host.now().getTime()) + 1);
  };

  /** Whether a request of some draft is taken; sets the expiry timer on the way. */
  const anyTaken = (): boolean => {
    let first: number | null = null;
    for (const slug of slugs()) {
      const at = nextExpiry(readRequests(host.drafts, slug), next.goneAt);
      if (at !== null && (first === null || at < first)) first = at;
    }
    expireAt(first);
    return first !== null;
  };

  /** A tool answers the talk through `next`: it is there, or has a message in work. */
  const toolHolds = (): boolean =>
    next.held() ||
    slugs().some((slug) =>
      readRequests(host.drafts, slug).some(
        (request) => request.status === 'taken' && request.heldBy !== null,
      ),
    );

  const hasWaiting = (): boolean => {
    const talk = !toolHolds();
    return slugs().some((slug) =>
      readRequests(host.drafts, slug).some((request) => waitsForInbox(request, talk)),
    );
  };

  /** A request may wait now that did not: a waiting tool or a waiting inbox take gets it. */
  const offer = (): void => {
    next.offer();
    if (hasWaiting()) host.inbox.wake();
  };

  const listening = createListening({
    now: () => host.now(),
    facts: () => {
      const taken = anyTaken();
      // The tool of `next` waits on while its agent works: its wait says nothing then.
      const waiting = host.inbox.waiting() || (next.waiting() && !taken);
      return { waiting, taken, tool: lastTool };
    },
    // The bar of every page shows the state, with or without drafts: one `listening` event. A
    // draft's Chat tab reads it with the draft's requests, so every draft hears it too.
    onChange: (state) => {
      host.events.publish('listening', state);
      for (const slug of slugs()) host.events.publish('requests', { slug });
    },
    timers,
  });
  host.inbox.onClose(() => {
    closed = true;
    listening.close();
    next.close();
    expireAt(null);
  });

  /** Tells the pages of the drafts that changed; a new listening state has told every draft. */
  const told = (changed: readonly string[], seen = false): void => {
    const all = seen ? listening.seen() : listening.refresh();
    if (all) return;
    for (const slug of new Set(changed)) host.events.publish('requests', { slug });
  };

  /** One draft's taken requests whose session is gone wait again, or fail. True when any did. */
  const expireDraft = (slug: string): boolean => {
    const { requests, expired } = expireTaken(
      readRequests(host.drafts, slug),
      host.now(),
      next.goneAt,
      host.t('studio.requests.toolGone'),
    );
    if (expired === 0) return false;
    writeRequests(host.drafts, slug, requests);
    for (const { id, status } of requests) if (status !== 'taken') activity.over(id);
    return true;
  };

  const sweep = (): void => {
    const changed = slugs().filter((slug) => {
      try {
        return expireDraft(slug);
      } catch {
        // Not written: the next sweep tries again.
        return false;
      }
    });
    told(changed);
    // A take that waits now gets them at once.
    if (changed.length > 0) offer();
  };

  /** The request's view, compared with its elements as they are now. */
  const present = async (
    request: StoredRequest,
    carry: Carry,
    inspect: Inspector | undefined,
  ): Promise<RequestView> => {
    if (!comparable(request)) return viewOf(request, carry, false);
    const now = await stampsNow(inspect, currentElements(request, carry));
    return viewOf(request, carry, isStale(inspect, request.stamps, now));
  };

  /** The request `id` and its draft; throws `REQUEST_NOT_FOUND`. */
  const locate = (id: string): { slug: string; request: StoredRequest } => {
    for (const slug of slugs()) {
      const request = readRequests(host.drafts, slug).find((each) => each.id === id);
      if (request) return { slug, request };
    }
    throw new KitvasError('REQUEST_NOT_FOUND', { id });
  };

  /** The taken request a tool calls about: the tool is there. Throws `REQUEST_NOT_TAKEN`. */
  const inWork = (id: string): { slug: string; request: StoredRequest } => {
    const found = locate(id);
    requireTaken(found.request);
    if (found.request.heldBy !== null) next.called(found.request.heldBy);
    return found;
  };

  const step = (id: string, now: AiStep, part = 0): void => {
    const { slug, request } = inWork(id);
    activity.step(id, part, now);
    const next = withStep(request, now, part);
    if (next) saveRequest(host.drafts, slug, next);
    told(next ? [slug] : [], true);
  };

  /** Every request of every draft that waits for the inbox, now taken, as the take hands them. */
  const takeAll = (by: string): { handed: InboxRequest[]; changed: string[] } => {
    const handed: InboxRequest[] = [];
    const changed: string[] = [];
    const talk = !toolHolds();
    for (const slug of slugs()) {
      try {
        const stored = readRequests(host.drafts, slug);
        const { requests, taken } = takeWaiting(stored, host.now(), by, talk);
        if (taken.length === 0) continue;
        // Read before the write: a draft that does not load keeps its requests waiting.
        const carry = carrierFor(host.drafts, slug, latestOf(slug));
        writeRequests(host.drafts, slug, requests);
        changed.push(slug);
        for (const request of taken) {
          const { id, kind, text } = request;
          handed.push({ id, slug, kind, text, elements: currentElements(request, carry) });
        }
      } catch {
        // Not written: this draft's requests wait for the next take.
      }
    }
    return { handed, changed };
  };

  return {
    async list(slug) {
      const latest = latestOf(slug);
      if (expireDraft(slug)) {
        told([slug]);
        offer();
      }
      const carry = carrierFor(host.drafts, slug, latest);
      const inspect = inspectorFor(host, slug);
      const stored = readRequests(host.drafts, slug).toReversed();
      const requests = await Promise.all(stored.map((each) => present(each, carry, inspect)));
      return { requests, listening: listening.current() };
    },

    listening: () => listening.current(),

    async create(slug, input) {
      const latest = latestOf(slug);
      const inspect = inspectorFor(host, slug);
      const stamps = await stampsNow(inspect, input.elements);
      const made = { id: randomUUID(), stamps, version: latest, at: host.now().toISOString() };
      const fresh = newStored(input, made);
      writeRequests(host.drafts, slug, addRequest(readRequests(host.drafts, slug), fresh, slug));
      if (fresh.note !== null) linkNote(host.drafts, slug, fresh.note, fresh.id);
      told([slug]);
      offer();
      const carry = carrierFor(host.drafts, slug, latest);
      return viewOf(fresh, carry, isStale(inspect, stamps, stamps));
    },

    async drop(slug, id) {
      const latest = latestOf(slug);
      const before = readRequests(host.drafts, slug);
      const { requests, request } = dropRequest(before, id);
      if (requests.some((each, index) => each !== before[index])) {
        writeRequests(host.drafts, slug, requests);
        activity.over(id);
        told([slug]);
        // The tool that had it in work is to stop, and the draft is free for the next message.
        offer();
      }
      return viewOf(request, carrierFor(host.drafts, slug, latest), false);
    },

    clear(slug) {
      latestOf(slug);
      writeRequests(host.drafts, slug, withoutClosed(readRequests(host.drafts, slug)));
      told([slug]);
    },

    locate,

    async show(id, part = 0) {
      // A part that is not there is refused before anything is kept of it.
      ofPart(locate(id).request, part, host.t);
      step(id, 'reading', part);
      const { slug, request } = locate(id);
      const draft = loadDraft(host.drafts, slug);
      const latest = latestVersion(draft);
      const inspect = inspectorFor(host, slug);
      if (!inspect) throw new KitvasError('INTERNAL', { detail: host.t('studio.edit.noEditor') });
      const carry = carrierFor(host.drafts, slug, latest);
      const asked = currentElements(ofPart(request, part, host.t), carry);
      const found = await Promise.all(asked.map((each) => inspect(each)));
      return {
        request: await present(request, carry, inspect),
        slug,
        tasks: request.parts.map((each) => each.task),
        format: styleFormat(editKit(host.kits, draft.kit.id)),
        // A gone element is left out: Claude cannot change what is not there.
        elements: found.filter((view): view is InspectView => view !== null),
        locked: lockedIdsNow(host.drafts, slug, latest),
        ops: request.ops,
      };
    },

    step,

    update(id, change) {
      const { slug, request } = inWork(id);
      saveRequest(host.drafts, slug, change(request));
      told([slug], true);
    },

    activity,

    async settle(id, answer) {
      const { slug, request } = inWork(id);
      const latest = latestOf(slug);
      const carry = carrierFor(host.drafts, slug, latest);
      let stamps: (string | null)[] | undefined;
      if (answer.kind === 'variants') {
        const locked = new Set(lockedIdsNow(host.drafts, slug, latest));
        refuseProblems(variantProblems(answer.variants, locked, host.t));
        // The variants belong to the elements as they are now: a change after this is stale.
        stamps = await stampsNow(inspectorFor(host, slug), currentElements(request, carry));
      }
      const settled = settleRequest(readRequests(host.drafts, slug), id, answer, {
        now: host.now(),
        version: latest,
        ...(stamps === undefined ? {} : { stamps }),
      });
      writeRequests(host.drafts, slug, settled.requests);
      activity.over(id);
      if (settled.request.status === 'answered' && settled.request.note !== null) {
        closeNote(host.drafts, slug, settled.request.note);
      }
      told([slug], true);
      offer();
      return viewOf(settled.request, carry, false);
    },

    decided(ids, decision) {
      const changed: string[] = [];
      for (const slug of slugs()) {
        const requests = readRequests(host.drafts, slug);
        if (!requests.some((each) => ids.includes(each.id))) continue;
        const marked = requests.map((each) =>
          ids.includes(each.id) ? { ...each, decision } : each,
        );
        writeRequests(host.drafts, slug, marked);
        changed.push(slug);
      }
      told(changed);
    },

    next: next.ask,

    giveBack(id) {
      const { slug, request } = locate(id);
      if (request.status !== 'taken') return;
      saveRequest(host.drafts, slug, backToWaiting(request));
      told([slug]);
      offer();
    },

    hasWaiting,

    sweep,

    began(by) {
      if (closed) return;
      // The tool that holds the talk stays the one the pages name.
      if (!toolHolds()) lastTool = { name: by, picksModel: false };
      listening.refresh();
    },

    ended(give, by) {
      if (closed) return [];
      const { handed, changed } = give ? takeAll(by) : { handed: [], changed: [] };
      told(changed, true);
      return handed;
    },
  };
}

/** One service per studio: the request routes and the inbox's take reach it through the inbox. */
const services = new WeakMap<Inbox, { drafts: DraftStore; service: RequestService }>();

export function requestsOf(host: RequestHost): RequestService {
  const known = services.get(host.inbox);
  if (known && known.drafts === host.drafts) return known.service;
  const service = createRequestService(host);
  services.set(host.inbox, { drafts: host.drafts, service });
  return service;
}
