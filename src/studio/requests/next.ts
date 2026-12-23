// The waiting of `next`: how an AI tool stands by for the messages of the talk. One tool holds the
// talk at a time, and it has one wait open; `requests.ts` says what there is to hand over
// (`handOver`) and calls `offer` when that may have changed. A tool is there while it waits, and
// for `TOOL_GONE_MS` after it last called; after a restart that time runs from the studio's start.

import { type DraftStore, loadDraft } from '../../drafts/index.ts';
import { LISTEN_GRACE_MS, TOOL_GONE_MS, type Tool } from '../api/requests/request-schemas.ts';
import type { Timers } from './listening.ts';
import { readRequests, type StoredRequest, saveRequest, writeRequests } from './request-file.ts';
import { nextMessage, takeStopped } from './request-rules.ts';

/** What there is for a tool: the message now taken for it, and those it is to stop. */
export type HandedOver = { id: string | null; stopped: string[] };
export type NextAnswer = HandedOver & { held: boolean };

export type NextWait = {
  answer: Promise<NextAnswer>;
  /** The caller left: the wait is given up, so nothing is handed to nobody. */
  cancel(): void;
};

export type NextDeps = {
  now(): Date;
  timers: Timers;
  handOver(tool: Tool): HandedOver;
  /** The tool did something now, or its wait ended. */
  changed(): void;
};

export type Next = {
  /** Asks for a message, and waits up to `ms` for one. `held` at once when another tool is there. */
  ask(tool: Tool, ms: number): NextWait;
  /** Something may be there for the tool that waits. */
  offer(): void;
  /** The tool called about a message it has in work. */
  called(tool: string): void;
  waiting(): boolean;
  /** Whether a tool waits or did anything in the last `LISTEN_GRACE_MS`. */
  held(): boolean;
  /** When a tool counts as gone, in ms since the epoch; `Infinity` while it waits. */
  goneAt(tool: string): number;
  /** Ends the wait with nothing: the studio is stopping. */
  close(): void;
};

export const NOTHING: HandedOver = { id: null, stopped: [] };
const isAny = (found: HandedOver): boolean => found.id !== null || found.stopped.length > 0;

/**
 * Takes the oldest message any draft has for the tool, and the ids it is to stop. `changed`: the
 * drafts whose file was written. A draft that cannot be read or written is left for the next call.
 */
export function handOver(
  drafts: DraftStore,
  tool: Tool,
  now: Date,
): HandedOver & { changed: string[] } {
  const stopped: string[] = [];
  const changed: string[] = [];
  let oldest: { slug: string; request: StoredRequest } | undefined;
  for (const slug of drafts.list()) {
    try {
      const told = takeStopped(readRequests(drafts, slug), tool.id);
      if (told.stopped.length > 0) {
        writeRequests(drafts, slug, told.requests);
        stopped.push(...told.stopped);
        changed.push(slug);
      }
      const request = nextMessage(told.requests, tool.id);
      if (!request || (oldest && oldest.request.at <= request.at)) continue;
      // A draft that does not load keeps its messages waiting.
      loadDraft(drafts, slug);
      oldest = { slug, request };
    } catch {
      // Not read or not written: the next call looks again.
    }
  }
  if (!oldest) return { id: null, stopped, changed };
  const { slug, request } = oldest;
  const taken: StoredRequest = {
    ...request,
    status: 'taken',
    takenAt: now.toISOString(),
    by: tool.name,
    heldBy: tool.id,
  };
  try {
    saveRequest(drafts, slug, taken);
  } catch {
    return { id: null, stopped, changed };
  }
  return { id: request.id, stopped, changed: [...changed, slug] };
}

type Waiter = { tool: Tool; settle(answer: NextAnswer): void; stopTimer(): void };

export function createNext(deps: NextDeps): Next {
  const started = deps.now().getTime();
  /** When each tool last did something. */
  const seen = new Map<string, number>();
  let waiter: Waiter | undefined;

  const see = (tool: string): void => {
    seen.set(tool, deps.now().getTime());
  };

  /** Whether a tool other than `except` waits or did anything a moment ago. */
  const heldBut = (except: string | null): boolean => {
    if (waiter && waiter.tool.id !== except) return true;
    const since = deps.now().getTime() - LISTEN_GRACE_MS;
    return [...seen].some(([id, at]) => id !== except && at > since);
  };

  /** Takes `mine` out of its place; false when it has ended already. */
  const leave = (mine: Waiter): boolean => {
    if (waiter !== mine) return false;
    waiter = undefined;
    mine.stopTimer();
    see(mine.tool.id);
    return true;
  };

  const end = (found: HandedOver): void => {
    const mine = waiter;
    if (!mine || !leave(mine)) return;
    mine.settle({ ...found, held: false });
    deps.changed();
  };

  return {
    ask(tool, ms) {
      if (heldBut(tool.id)) {
        const answer = Promise.resolve({ ...NOTHING, held: true });
        return { answer, cancel: () => undefined };
      }
      // An older wait of the same tool ends with nothing.
      end(NOTHING);
      see(tool.id);
      const found = deps.handOver(tool);
      if (ms <= 0 || isAny(found)) {
        deps.changed();
        return { answer: Promise.resolve({ ...found, held: false }), cancel: () => undefined };
      }
      const { promise, resolve } = Promise.withResolvers<NextAnswer>();
      const stopTimer = deps.timers.set(() => end(NOTHING), ms);
      const mine: Waiter = { tool, settle: resolve, stopTimer };
      waiter = mine;
      deps.changed();
      return {
        answer: promise,
        cancel: () => {
          if (leave(mine)) deps.changed();
        },
      };
    },

    offer() {
      if (!waiter) return;
      const found = deps.handOver(waiter.tool);
      if (isAny(found)) end(found);
    },

    called: see,

    waiting: () => waiter !== undefined,

    held: () => heldBut(null),

    goneAt(tool) {
      if (waiter?.tool.id === tool) return Number.POSITIVE_INFINITY;
      return (seen.get(tool) ?? started) + TOOL_GONE_MS;
    },

    close: () => end(NOTHING),
  };
}
