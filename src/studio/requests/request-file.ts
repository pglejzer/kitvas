// Requests to Claude kept on disk (spec 4d, goal 1; plan 17, task A): `<draft>/requests.json`,
// beside `draft.json`, so none is lost while no Claude session listens or the studio restarts.
// The studio is the file's only writer; the CLI goes through the studio's API. A request keeps
// what its view needs, when Claude took it, and a stamp of each element as it was when the
// request was made (`stamps.ts`), so an answer made before the person changed one shows as
// out of date.

import { type DraftStore, serializeJson, writeSideFile } from '../../drafts/index.ts';
import { EditOpSchema, ELEMENT_ID, StyleContextSchema } from '../../edit/index.ts';
import { LinkTargetSchema, type Zod, z } from '../../shared/index.ts';
import {
  AiSchema,
  AiStepSchema,
  DecisionSchema,
  MAX_REQUEST_ELEMENTS,
  MAX_REQUEST_TEXT,
  MAX_VARIANT_CHANGES,
  PartViewSchema,
  REQUEST_KINDS,
  REQUEST_STATUSES,
  RequestAnswerSchema,
  RequestImagesSchema,
  TabSchema,
} from '../api/requests/request-schemas.ts';

export const REQUESTS_FILE = 'requests.json';
/** Closed requests (answered, failed, dropped) kept beside the open ones; the oldest go first. */
export const MAX_CLOSED_REQUESTS = 100;
/** A stamp: sha256 hex of an element as the editor reads it. */
export const STAMP = /^[0-9a-f]{64}$/;

const Element = z.string().max(200).regex(ELEMENT_ID);
const Time = z.string().min(1).max(40);

const Target = LinkTargetSchema.nullable();

/** A change the studio made for a message, with what puts it back. */
export const StoredChangeSchema = z.strictObject({
  at: Time,
  version: z.number().int().min(1),
  ops: z.array(EditOpSchema),
  inverse: z.array(EditOpSchema),
  links: z.array(z.strictObject({ element: Element, to: Target, before: Target })),
  routes: z.array(
    z.strictObject({ flow: z.string(), path: z.string(), to: Target, before: Target }),
  ),
});
export type StoredChange = Zod.infer<typeof StoredChangeSchema>;

export const StoredRequestSchema = z.strictObject({
  id: z.uuid(),
  kind: z.enum(REQUEST_KINDS),
  /** The elements as `version` named them when the request was made. */
  elements: z.array(Element).max(MAX_REQUEST_ELEMENTS),
  /** One stamp per element, when the request was made; `null`: it could not be read then. */
  stamps: z.array(z.string().regex(STAMP).nullable()).max(MAX_REQUEST_ELEMENTS),
  context: StyleContextSchema,
  text: z.string().max(MAX_REQUEST_TEXT),
  /** The refused edit of an `ask` (4a to 4c); empty for the other kinds. */
  ops: z.array(EditOpSchema).max(MAX_VARIANT_CHANGES),
  /** The note a `note` request carries (goal 3). */
  note: z.uuid().nullable(),
  /** The latest version when the request was made. */
  version: z.number().int().min(1),
  at: Time,
  status: z.enum(REQUEST_STATUSES),
  /** When a take handed it to Claude; `null` while it waits. */
  takenAt: Time.nullable(),
  answer: RequestAnswerSchema.nullable(),
  /** When the answer came, and the version whose element ids the answer uses. */
  answeredAt: Time.nullable(),
  answeredVersion: z.number().int().min(1).nullable(),
  // The talk. An entry written before it reads with these empty.
  ai: AiSchema.nullable().default(null),
  tab: TabSchema.nullable().default(null),
  follows: z.uuid().nullable().default(null),
  images: RequestImagesSchema.default([]),
  steps: z.array(AiStepSchema).default([]),
  changes: z.array(StoredChangeSchema).default([]),
  decision: DecisionSchema.default(null),
  /** The name of the tool that took it. */
  by: z.string().nullable().default(null),
  /**
   * The id of the tool that took it through `next` and has it in work. A dropped one keeps the id
   * until the tool was told to stop.
   */
  heldBy: z.string().nullable().default(null),
  /** Several agents share it out. */
  team: z.boolean().default(false),
  /** What the lead shared out, in the parts' order; `task`: what it wrote for the part's agent. */
  parts: z.array(PartViewSchema.extend({ task: z.string() })).default([]),
});
export type StoredRequest = Zod.infer<typeof StoredRequestSchema>;

/** The file's frame; each request is read on its own, so one broken entry costs only itself. */
const RequestsFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  requests: z.array(z.unknown()),
});

export const isOpen = (request: StoredRequest): boolean =>
  request.status === 'waiting' || request.status === 'taken';

/** The entries as written, oldest first. A file that is missing or does not read holds none. */
function entriesOf(drafts: DraftStore, slug: string): unknown[] {
  try {
    const file = RequestsFileSchema.safeParse(drafts.readJson(slug, REQUESTS_FILE));
    return file.success ? file.data.requests : [];
  } catch {
    // Not JSON: the requests only help the editor, so a broken file never stops the studio.
    return [];
  }
}

/** The stored requests, oldest first, without the entries that do not read. */
export function readRequests(drafts: DraftStore, slug: string): StoredRequest[] {
  return entriesOf(drafts, slug).flatMap((entry) => {
    const parsed = StoredRequestSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
}

/** Every open request, and the newest `MAX_CLOSED_REQUESTS` closed ones, in their order. */
export function pruneRequests(requests: readonly StoredRequest[]): StoredRequest[] {
  const closed = requests.filter((request) => !isOpen(request));
  const dropped = new Set(
    closed.slice(0, Math.max(0, closed.length - MAX_CLOSED_REQUESTS)).map((request) => request.id),
  );
  return requests.filter((request) => !dropped.has(request.id));
}

/**
 * Written whole or not at all, as the other files a write of the studio changes, and never over a
 * file that does not read (`FILE_UNREADABLE`). An entry that does not read (a newer kitvas wrote
 * it) stays in the file as it is.
 */
export function writeRequests(
  drafts: DraftStore,
  slug: string,
  requests: readonly StoredRequest[],
): void {
  const unread = entriesOf(drafts, slug).filter(
    (entry) => !StoredRequestSchema.safeParse(entry).success,
  );
  const file = { schemaVersion: 1, requests: [...unread, ...pruneRequests(requests)] };
  writeSideFile(drafts, slug, REQUESTS_FILE, RequestsFileSchema, serializeJson(file));
}

/** The list with `next` in the place of the request it was. */
export const replaced = (
  requests: readonly StoredRequest[],
  next: StoredRequest,
): StoredRequest[] => requests.map((request) => (request.id === next.id ? next : request));

/** Writes one request into the draft's list as it is on disk now. */
export const saveRequest = (drafts: DraftStore, slug: string, request: StoredRequest): void =>
  writeRequests(drafts, slug, replaced(readRequests(drafts, slug), request));
