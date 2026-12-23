// A message that several agents share out (`team` of a request), and what the page shows of any
// agent's work: the shapes of the routes in `team-routes.ts`. Part 0 is the lead, or the one agent
// of a message without a team; the others are numbered from 1, as `parts` of the request has them.

import { type Zod, z } from '../../../shared/index.ts';
import {
  AiStepSchema,
  MAX_NOTE,
  MAX_PART_TASK,
  MAX_PARTS,
  PartViewSchema,
} from './request-schemas.ts';

/** The most of an agent's words one post carries. */
const MAX_SAID = 8_000;

const Part = z.number().int().min(0).max(MAX_PARTS);

/** The query `part` of the routes an agent calls: whose call it is; absent, the lead's. */
export const PartQuerySchema = z.coerce.number().pipe(Part);

/** POST `/api/v1/requests/{id}/split`: the lead shares the work out, once. */
export const SplitSchema = z.strictObject({
  parts: z
    .array(
      PartViewSchema.pick({ title: true, elements: true }).extend({
        task: z.string().trim().min(1).max(MAX_PART_TASK),
      }),
    )
    .min(1)
    .max(MAX_PARTS),
});
export type Split = Zod.infer<typeof SplitSchema>;
/** `accepted: false`: nothing was shared out, and `reason` says why in words. */
export const SplitAnswerSchema = z.strictObject({
  accepted: z.boolean(),
  reason: z.string().nullable(),
});

/** POST `/api/v1/requests/{id}/part`: the agent of a part ended. */
export const PartEndSchema = z.strictObject({
  part: Part.min(1),
  failed: z.boolean(),
});

/** What an agent said or used since the last post. `tokens`: all it has used so far. */
const HeardSchema = z.strictObject({
  part: Part,
  said: z.string().min(1).max(MAX_SAID).optional(),
  note: z.string().trim().min(1).max(MAX_NOTE).optional(),
  tokens: z.number().int().min(0).optional(),
});
export type Heard = Zod.infer<typeof HeardSchema>;
/** POST `/api/v1/requests/{id}/activity`. */
export const HeardAllSchema = z.strictObject({ items: z.array(HeardSchema).min(1).max(100) });

/** One line of an agent's work. `findings`: what the change left to fix. */
const LogEntrySchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('step'), at: z.string(), step: AiStepSchema }),
  z.strictObject({ kind: z.literal('said'), at: z.string(), text: z.string() }),
  z.strictObject({ kind: z.literal('note'), at: z.string(), text: z.string() }),
  z.strictObject({ kind: z.literal('changed'), at: z.string(), findings: z.number().int().min(0) }),
  z.strictObject({ kind: z.literal('refused'), at: z.string(), reason: z.string() }),
]);
export type LogEntry = Zod.infer<typeof LogEntrySchema>;

const AgentWorkSchema = z.strictObject({
  part: Part,
  /** When it began and ended, ISO; `until` is null while it works. */
  since: z.string(),
  until: z.string().nullable(),
  tokens: z.number().int().min(0),
  log: z.array(LogEntrySchema),
});
export type AgentWork = Zod.infer<typeof AgentWorkSchema>;

/**
 * GET `/api/v1/requests/{id}/activity`: the agents that began, by their part. None when the studio
 * started again since: it is kept in memory only.
 */
export const ActivitySchema = z.strictObject({
  /** The studio's clock, for the time of what still works. */
  now: z.string(),
  agents: z.array(AgentWorkSchema),
});
export type Activity = Zod.infer<typeof ActivitySchema>;
