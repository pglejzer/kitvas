// How a request's status moves (spec 4d, goals 1 and 9; plan 17, task A). Pure: lists in, lists
// out; `requests.ts` reads and writes the file around them.
//
//   waiting --take--> taken --answer/done--> answered
//      ^                |  \--fail--------> failed
//      +---15 minutes---+
//   waiting, taken, answered, failed --drop--> dropped (the person took it back)
//
// A message a tool took through `next` (`heldBy`) never waits again by time: it fails once the
// tool is gone, since the tool may have changed the page for it.
//
// Only a `taken` request takes Claude's answer: one that waits again, was answered or was dropped
// refuses it, so a late session never overwrites what the person sees.

import { KitvasError } from '../../shared/index.ts';
import {
  type AiStep,
  MAX_OPEN_REQUESTS,
  MAX_STEPS,
  type NewRequest,
  type RequestAnswer,
  TAKEN_TIMEOUT_MS,
} from '../api/requests/request-schemas.ts';
import { isOpen, replaced, type StoredRequest } from './request-file.ts';

export type Moved = { requests: StoredRequest[]; request: StoredRequest };

/** A request as it is kept when the editor makes it: it waits. */
export const newStored = (
  input: NewRequest,
  made: Pick<StoredRequest, 'id' | 'stamps' | 'version' | 'at'>,
): StoredRequest => ({
  ...made,
  kind: input.kind,
  elements: input.elements,
  context: input.context,
  text: input.text,
  ops: input.ops ?? [],
  note: input.note ?? null,
  status: 'waiting',
  takenAt: null,
  answer: null,
  answeredAt: null,
  answeredVersion: null,
  ai: input.ai ?? null,
  tab: input.tab ?? null,
  follows: input.follows ?? null,
  images: input.images ?? [],
  steps: [],
  changes: [],
  decision: null,
  by: null,
  heldBy: null,
  team: input.team ?? false,
  parts: [],
});

/** The request with `changed` in part `part`, the first of which is 1. */
export const withPart = (
  request: StoredRequest,
  part: number,
  changed: Pick<StoredRequest['parts'][number], 'state' | 'step'>,
): StoredRequest => ({
  ...request,
  parts: request.parts.map((each, at) => (at === part - 1 ? { ...each, ...changed } : each)),
});

/**
 * What an agent does now, kept: the steps of part 0 are the message's own, a part holds its last
 * one. `null` when that is no news.
 */
export function withStep(request: StoredRequest, step: AiStep, part: number): StoredRequest | null {
  if (part === 0) {
    if (request.steps.at(-1) === step) return null;
    return { ...request, steps: [...request.steps, step].slice(-MAX_STEPS) };
  }
  const work = request.parts[part - 1];
  if (work === undefined || (work.state === 'working' && work.step === step)) return null;
  return withPart(request, part, { state: 'working', step });
}

export const openCount = (requests: readonly StoredRequest[]): number =>
  requests.filter(isOpen).length;

/** The chat is cleared: only what still waits or is at work stays. */
export const withoutClosed = (requests: readonly StoredRequest[]): StoredRequest[] =>
  requests.filter(isOpen);

/** The request `id`; throws `REQUEST_NOT_FOUND`. */
export function findRequest(requests: readonly StoredRequest[], id: string): StoredRequest {
  const found = requests.find((request) => request.id === id);
  if (!found) throw new KitvasError('REQUEST_NOT_FOUND', { id });
  return found;
}

/** A new waiting request at the end. Throws `REQUEST_LIMIT` when `max` are open already. */
export function addRequest(
  requests: readonly StoredRequest[],
  fresh: StoredRequest,
  slug: string,
  max = MAX_OPEN_REQUESTS,
): StoredRequest[] {
  if (openCount(requests) >= max) throw new KitvasError('REQUEST_LIMIT', { slug, max });
  return [...requests, fresh];
}

/** Whether an inbox take may have the request; `talk`: the messages of the talk too. */
export const waitsForInbox = (request: StoredRequest, talk: boolean): boolean =>
  request.status === 'waiting' && (talk || request.ai === null);

/** Every request that waits for an inbox take, now taken by the tool named `by`. */
export function takeWaiting(
  requests: readonly StoredRequest[],
  now: Date,
  by: string,
  talk: boolean,
): { requests: StoredRequest[]; taken: StoredRequest[] } {
  const taken: StoredRequest[] = [];
  const next = requests.map((request) => {
    if (!waitsForInbox(request, talk)) return request;
    const moved: StoredRequest = { ...request, status: 'taken', takenAt: now.toISOString(), by };
    taken.push(moved);
    return moved;
  });
  return { requests: next, taken };
}

/** The draft's oldest waiting message of the talk; none while the tool has one of it in work. */
export function nextMessage(
  requests: readonly StoredRequest[],
  tool: string,
): StoredRequest | undefined {
  if (requests.some((each) => each.status === 'taken' && each.heldBy === tool)) return undefined;
  return requests.find((each) => each.status === 'waiting' && each.ai !== null);
}

/** The messages dropped while the tool had them in work, each told once. */
export function takeStopped(
  requests: readonly StoredRequest[],
  tool: string,
): { requests: StoredRequest[]; stopped: string[] } {
  const stopped: string[] = [];
  const next = requests.map((request) => {
    if (request.status !== 'dropped' || request.heldBy !== tool) return request;
    stopped.push(request.id);
    return { ...request, heldBy: null };
  });
  return { requests: next, stopped };
}

/** A taken request nobody works on now: it waits as a new one does. */
export const backToWaiting = (request: StoredRequest): StoredRequest => ({
  ...request,
  status: 'waiting',
  takenAt: null,
  by: null,
  heldBy: null,
  steps: [],
  parts: [],
});

/** When the tool of this id counts as gone, in ms since the epoch; `Infinity` while it waits. */
export type GoneAt = (tool: string) => number;

/** When a taken request expires, in ms since the epoch; a time that does not read is due. */
export function expiresAt(request: StoredRequest, goneAt: GoneAt): number {
  if (request.heldBy !== null) return goneAt(request.heldBy);
  const at = request.takenAt === null ? Number.NaN : Date.parse(request.takenAt);
  return Number.isNaN(at) ? 0 : at + TAKEN_TIMEOUT_MS;
}

/**
 * Taken requests whose session ended: one of an inbox take waits again, one a tool took through
 * `next` fails with the words `gone`.
 */
export function expireTaken(
  requests: readonly StoredRequest[],
  now: Date,
  goneAt: GoneAt,
  gone: string,
): { requests: StoredRequest[]; expired: number } {
  let expired = 0;
  const next = requests.map((request): StoredRequest => {
    if (request.status !== 'taken' || expiresAt(request, goneAt) > now.getTime()) return request;
    expired += 1;
    if (request.heldBy === null) return backToWaiting(request);
    return {
      ...request,
      status: 'failed',
      answer: { kind: 'failed', reason: gone },
      answeredAt: now.toISOString(),
      heldBy: null,
    };
  });
  return { requests: next, expired };
}

/** The earliest time a taken request expires; `null` with none taken. */
export function nextExpiry(requests: readonly StoredRequest[], goneAt: GoneAt): number | null {
  const times = requests
    .filter((request) => request.status === 'taken')
    .map((request) => expiresAt(request, goneAt));
  return times.length === 0 ? null : Math.min(...times);
}

/** Throws `REQUEST_NOT_TAKEN` unless Claude holds the request now. */
export function requireTaken(request: StoredRequest): void {
  if (request.status !== 'taken') throw new KitvasError('REQUEST_NOT_TAKEN', { id: request.id });
}

/**
 * Claude's answer to a taken request: variants or a closing word make it `answered`, a reason
 * makes it `failed`. `version` is the latest one now: the answer's element ids are its ids.
 * `stamps`: the elements as they are now, which the variants were made for.
 */
export function settleRequest(
  requests: readonly StoredRequest[],
  id: string,
  answer: RequestAnswer,
  at: { now: Date; version: number; stamps?: (string | null)[] },
): Moved {
  const current = findRequest(requests, id);
  requireTaken(current);
  const request: StoredRequest = {
    ...current,
    status: answer.kind === 'failed' ? 'failed' : 'answered',
    answer,
    answeredAt: at.now.toISOString(),
    answeredVersion: at.version,
    stamps: at.stamps ?? current.stamps,
    heldBy: null,
  };
  return { requests: replaced(requests, request), request };
}

/** The person takes a request back, whatever it came to; a dropped one stays as it is. */
export function dropRequest(requests: readonly StoredRequest[], id: string): Moved {
  const current = findRequest(requests, id);
  if (current.status === 'dropped') return { requests: [...requests], request: current };
  const request: StoredRequest = { ...current, status: 'dropped' };
  return { requests: replaced(requests, request), request };
}
