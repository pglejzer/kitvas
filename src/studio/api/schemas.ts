// Shapes of API payloads and path parameters. Draft data uses the drafts module's own schemas.

import { DRAFT_KINDS, StatesSchema } from '../../drafts/index.ts';
import { KIT_ID, SLUG, z } from '../../shared/index.ts';
import { JobSchema } from '../jobs/job.ts';
import { PAGE_PATH } from '../security/open-links.ts';
import { BuildEventSchema, SourceEventSchema } from './edit/edit-schemas.ts';
import { FlowsEventSchema } from './flows/flow-schemas.ts';
import { ToolNameSchema, WaitSecondsSchema } from './requests/request-schemas.ts';
import { CommentsEventSchema } from './share/comment-schemas.ts';
import { SharingViewSchema } from './share/share-schemas.ts';
import { DraftsEventSchema } from './trash/trash-schemas.ts';

export const NoParams = z.strictObject({});
export const SlugParams = z.strictObject({ slug: z.string().regex(SLUG) });
export const KitParams = z.strictObject({ id: z.string().regex(KIT_ID) });
export const VersionParams = z.strictObject({
  slug: z.string().regex(SLUG),
  number: z.string().regex(/^[1-9][0-9]{0,5}$/),
});

/** A change that carries no fields; unknown ones are still refused. */
export const EmptyBody = z.strictObject({});

export const StoppingSchema = z.strictObject({ stopping: z.literal(true) });

export const StatusSchema = z.strictObject({
  name: z.literal('kitvas'),
  version: z.string(),
  startedAt: z.string(),
  framePort: z.number().int(),
});

export const DraftItemSchema = z.strictObject({
  slug: z.string(),
  title: z.string().nullable(),
  kit: z.string().nullable(),
  kind: z.enum(DRAFT_KINDS).nullable(),
  version: z.number().int(),
  valid: z.boolean(),
});

export const DraftListSchema = z.strictObject({
  items: z.array(DraftItemSchema),
  nextCursor: z.string().nullable(),
});

export const VersionCreatedSchema = z.strictObject({
  slug: z.string(),
  version: z.number().int(),
});

export const VersionSchema = z.strictObject({
  slug: z.string(),
  number: z.number().int(),
  createdAt: z.string(),
  built: z.boolean(),
  states: StatesSchema,
  /** The full check's screenshot below the version's `build/` (`shots/filled-1280.png`); `null` without one. */
  shot: z.string().nullable(),
  /**
   * The last full check's counts, and `partly` when it skipped a check; `null` when the version was
   * never checked.
   */
  check: z
    .strictObject({ fix: z.number().int(), review: z.number().int(), partly: z.boolean() })
    .nullable(),
});

export const OpenApiSchema = z.record(z.string(), z.unknown());

export const JobParams = z.strictObject({ id: z.uuid() });

export const JobListSchema = z.strictObject({
  items: z.array(JobSchema),
  nextCursor: z.string().nullable(),
});

/** One event of the events stream, for the API document. */
export const StudioEventSchema = z.discriminatedUnion('event', [
  z.strictObject({ event: z.literal('job'), id: z.string(), data: JobSchema }),
  z.strictObject({
    event: z.literal('inbox'),
    id: z.string(),
    data: z.strictObject({ pending: z.number().int() }),
  }),
  z.strictObject({ event: z.literal('source'), id: z.string(), data: SourceEventSchema }),
  z.strictObject({ event: z.literal('build'), id: z.string(), data: BuildEventSchema }),
  z.strictObject({ event: z.literal('drafts'), id: z.string(), data: DraftsEventSchema }),
  z.strictObject({ event: z.literal('flows'), id: z.string(), data: FlowsEventSchema }),
  z.strictObject({ event: z.literal('sharing'), id: z.string(), data: SharingViewSchema }),
  z.strictObject({ event: z.literal('comments'), id: z.string(), data: CommentsEventSchema }),
  z.strictObject({ event: z.literal('reset'), id: z.string(), data: z.strictObject({}) }),
]);

/** A take of `kitvas inbox`; `tool` names the AI tool that reads what it prints. */
export const TakeNotesSchema = z.strictObject({
  timeout: WaitSecondsSchema,
  tool: ToolNameSchema.optional(),
});

export const LinkRequestSchema = z.strictObject({ path: z.string().regex(PAGE_PATH) });

/** One code on two addresses: `kitvas.localhost`, and `localhost` for a browser without it. */
export const LinkSchema = z.strictObject({
  url: z.string(),
  fallbackUrl: z.string(),
});
