// Click-through flows: where a link leads and the project's list of flows (`.kitvas/flows.json`).

import { type Zod, z } from '../deps/zod.ts';
import { SLUG, STATE_ID } from './names.ts';

export const FLOWS_FILE = 'flows.json';
export const MAX_FLOWS = 100;

/** A draft, and one of its states; no state means the draft's default one. */
export const LinkTargetSchema = z.strictObject({
  draft: z.string().regex(SLUG),
  state: z.string().regex(STATE_ID).optional(),
});
export type LinkTarget = Zod.infer<typeof LinkTargetSchema>;

export const FlowSchema = z.strictObject({
  id: z.string().regex(SLUG),
  name: z.string().min(1).max(80),
  start: LinkTargetSchema,
});
export type Flow = Zod.infer<typeof FlowSchema>;

export const FlowsFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  flows: z.array(FlowSchema).max(MAX_FLOWS),
});
export type FlowsFile = Zod.infer<typeof FlowsFileSchema>;
