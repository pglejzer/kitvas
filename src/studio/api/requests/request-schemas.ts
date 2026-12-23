// Requests to Claude from the editor (spec 4d, goals 1 and 2; plan 17): the shapes the studio
// API takes and gives. A request is kept in `<draft>/requests.json` (`src/studio/requests/`);
// Claude takes it through `kitvas inbox`, reads it with `kitvas request show` and answers with
// variants (`kitvas request answer`), a closing word (`done`) or a reason (`fail`). The lists and
// limits are in `request-limits.ts`, re-exported here.

import {
  EditOpSchema,
  ELEMENT_ID,
  IMAGE_FILE,
  PROP_NAME,
  PropValueSchema,
  STYLE_PROPERTIES,
  StyleContextSchema,
  StyleValueSchema,
  UTILITY,
} from '../../../edit/index.ts';
import { ComponentSchema } from '../../../kit/index.ts';
import { RouteSchema, type Zod, z } from '../../../shared/index.ts';
import { InspectSchema } from '../edit/edit-schemas.ts';
import {
  AI_EFFORTS,
  AI_MODELS,
  AI_STEPS,
  LISTENING_STATES,
  MAX_PART_TITLE,
  MAX_REQUEST_ELEMENTS,
  MAX_REQUEST_IMAGES,
  MAX_REQUEST_TEXT,
  MAX_REQUEST_WORDS,
  MAX_VARIANT_CHANGES,
  MAX_VARIANT_LABEL,
  MAX_VARIANTS,
  PART_STATES,
  REQUEST_KINDS,
  REQUEST_STATUSES,
} from './request-limits.ts';

export * from './request-limits.ts';

const Element = z.string().max(200).regex(ELEMENT_ID);
const Id = z.uuid();

/**
 * One change of a variant, in the small form Claude writes (spec 4d, goal 2). The studio turns it
 * into ops with the panel's own code, against the elements as they are when it is previewed.
 */
export const VariantChangeSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('style'),
    id: Element,
    property: z.enum(STYLE_PROPERTIES),
    value: StyleValueSchema,
  }),
  z.strictObject({
    kind: z.literal('prop'),
    id: Element,
    name: z.string().regex(PROP_NAME),
    value: PropValueSchema,
  }),
  z.strictObject({ kind: z.literal('text'), id: Element, value: z.string().max(2_000) }),
  /** Tailwind drafts: a utility added (`before: null`), swapped or removed (`value: null`). */
  z.strictObject({
    kind: z.literal('utility'),
    id: Element,
    value: z.string().regex(UTILITY).nullable(),
    before: z.string().regex(UTILITY).nullable(),
  }),
]);
export type VariantChange = Zod.infer<typeof VariantChangeSchema>;

export const VariantSchema = z.strictObject({
  label: z.string().trim().min(1).max(MAX_VARIANT_LABEL),
  changes: z.array(VariantChangeSchema).min(1).max(MAX_VARIANT_CHANGES),
});
export type Variant = Zod.infer<typeof VariantSchema>;

/** The model and the effort the person picked; a request that has them is a message of the talk. */
export const AiSchema = z.strictObject({
  model: z.enum(AI_MODELS),
  effort: z.enum(AI_EFFORTS),
});
export const AiStepSchema = z.enum(AI_STEPS);
export type AiStep = Zod.infer<typeof AiStepSchema>;
/**
 * What one agent of a team does; the parts are numbered from 1 in their order, and 0 is the lead.
 * `step`: what it does now, while it works.
 */
export const PartViewSchema = z.strictObject({
  title: z.string().trim().min(1).max(MAX_PART_TITLE),
  elements: z.array(Element).min(1).max(MAX_REQUEST_ELEMENTS),
  state: z.enum(PART_STATES),
  step: AiStepSchema.nullable(),
});
export type PartView = Zod.infer<typeof PartViewSchema>;
/** Kept, or put back as it was before the message; `null` until the person decides. */
export const DecisionSchema = z.enum(['kept', 'undone']).nullable();
/** The editor tab a message came from, as `client/studio/edit/sync/tab.ts` makes it. */
export const TabSchema = z.string().regex(/^[0-9a-f]{32}$/);
/** Files of the draft's `src/img`. */
export const RequestImagesSchema = z.array(z.string().regex(IMAGE_FILE)).max(MAX_REQUEST_IMAGES);

/** A new request from the editor. `ops`: the refused edit of an `ask` (4a to 4c). */
export const NewRequestSchema = z.strictObject({
  kind: z.enum(REQUEST_KINDS),
  elements: z.array(Element).max(MAX_REQUEST_ELEMENTS),
  context: StyleContextSchema,
  text: z.string().trim().max(MAX_REQUEST_TEXT),
  ops: z.array(EditOpSchema).max(MAX_VARIANT_CHANGES).optional(),
  /** The note a `note` request carries (goal 3). */
  note: Id.nullable().optional(),
  ai: AiSchema.optional(),
  tab: TabSchema.optional(),
  /** The message this one goes on from. */
  follows: Id.optional(),
  images: RequestImagesSchema.optional(),
  /** Several agents share it out. It may name no element: it is then about the whole page. */
  team: z.literal(true).optional(),
});
export type NewRequest = Zod.infer<typeof NewRequestSchema>;

/** What a request came to. */
export const RequestAnswerSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('variants'), variants: z.array(VariantSchema).min(1) }),
  z.strictObject({ kind: z.literal('done'), message: z.string().max(MAX_REQUEST_WORDS) }),
  z.strictObject({ kind: z.literal('failed'), reason: z.string().max(MAX_REQUEST_WORDS) }),
]);
export type RequestAnswer = Zod.infer<typeof RequestAnswerSchema>;

/** A request as the editor shows it. `stale`: an element changed since it was made. */
export const RequestViewSchema = z.strictObject({
  id: Id,
  kind: z.enum(REQUEST_KINDS),
  elements: z.array(Element),
  context: StyleContextSchema,
  text: z.string(),
  version: z.number().int().min(1),
  at: z.string(),
  status: z.enum(REQUEST_STATUSES),
  note: Id.nullable(),
  stale: z.boolean(),
  answer: RequestAnswerSchema.nullable(),
  ai: AiSchema.nullable(),
  follows: Id.nullable(),
  images: RequestImagesSchema,
  steps: z.array(AiStepSchema),
  /** It changed the page. */
  changed: z.boolean(),
  decision: DecisionSchema,
  /** The name of the tool that took it. */
  by: z.string().nullable(),
  team: z.boolean(),
  /** Empty until the lead shared the work out. */
  parts: z.array(PartViewSchema),
});
export type RequestView = Zod.infer<typeof RequestViewSchema>;

export const ToolNameSchema = z.string().trim().min(1).max(40);
/** The AI tool that asks for messages; `picksModel`: it works with the model a message names. */
export const ToolSchema = z.strictObject({
  id: z.string().min(8).max(64),
  name: ToolNameSchema,
  picksModel: z.boolean(),
});
export type Tool = Zod.infer<typeof ToolSchema>;

/** How long a take waits when nothing waits for it: whole seconds; absent is 0. */
export const WaitSecondsSchema = z.number().int().min(0).max(600).optional();

/**
 * Whether an AI tool takes the requests now (spec 4d, goal 1), and the last one that asked for
 * them. The studio has one session: `GET /api/v1/listening` answers it, and the `listening` event
 * carries each new one.
 */
export const ListeningSchema = z.strictObject({
  state: z.enum(LISTENING_STATES),
  /** When the state began, ISO; `null` when no session was seen since the studio started. */
  since: z.string().nullable(),
  tool: ToolSchema.omit({ id: true }).nullable(),
});
export type Listening = Zod.infer<typeof ListeningSchema>;

/** GET `/api/v1/drafts/{slug}/requests`: the draft's requests, newest first, and the session. */
export const RequestsSchema = z.strictObject({
  requests: z.array(RequestViewSchema),
  listening: ListeningSchema,
});
export type Requests = Zod.infer<typeof RequestsSchema>;

/** What `kitvas request show` prints: everything Claude needs to answer one request. */
export const RequestContextSchema = z.strictObject({
  request: RequestViewSchema,
  slug: z.string(),
  /** What the lead wrote for each part of `request.parts`, in their order. */
  tasks: z.array(z.string()),
  format: z.enum(['scss', 'tailwind']),
  /** Each element of the request as the editor's inspect sees it now; a gone one is left out. */
  elements: z.array(InspectSchema),
  /** Locked element ids of the draft (goal 4): never to be changed. */
  locked: z.array(Element),
  /** The refused edit of an `ask`, as the editor sent it (ids of `request.version`); else empty. */
  ops: z.array(EditOpSchema),
  /** The files a change may touch, as they are now: each element's TSX and its sheet. */
  sources: z.array(z.strictObject({ file: z.string(), text: z.string() })),
  /** The page's elements, one line each. */
  outline: z.string(),
  /** The kit's entry of each component the sources use. */
  catalog: z.array(ComponentSchema),
  /** The project's decisions, as written. */
  decisions: z.string(),
  images: RequestImagesSchema,
  /** The last messages of the chat, oldest first, each with the elements it was about. */
  talk: z.array(
    z.strictObject({
      elements: z.array(Element),
      text: z.string(),
      answer: z.string().nullable(),
      decision: DecisionSchema,
    }),
  ),
  /** The flows that hold this draft. */
  flows: z.array(
    z.strictObject({ id: z.string(), name: z.string(), routes: z.array(RouteSchema) }),
  ),
  /** The screens a link or an address may lead to. */
  screens: z.array(z.strictObject({ slug: z.string(), title: z.string() })),
});
export type RequestContext = Zod.infer<typeof RequestContextSchema>;

/** POST `/api/v1/requests/next`: a tool asks for one message of the talk. */
export const NextRequestSchema = z.strictObject({ tool: ToolSchema, timeout: WaitSecondsSchema });
export const NextAnswerSchema = z.strictObject({
  /** Another tool answers the talk: nothing was handed over. */
  held: z.boolean(),
  request: RequestContextSchema.nullable(),
  /** Messages this tool had in work that the person stopped. */
  stopped: z.array(Id),
});

/** POST `/api/v1/requests/{id}/answer`, `/done` and `/fail` bodies. */
export const VariantsAnswerSchema = z.strictObject({
  variants: z.array(VariantSchema).min(1).max(MAX_VARIANTS),
});
export const DoneSchema = z.strictObject({ message: z.string().trim().max(MAX_REQUEST_WORDS) });
export const FailSchema = z.strictObject({
  reason: z.string().trim().min(1).max(MAX_REQUEST_WORDS),
});
