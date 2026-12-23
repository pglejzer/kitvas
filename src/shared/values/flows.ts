// Click-through flows: where a link leads and the project's list of flows (`.kitvas/flows.json`).

import { type Zod, z } from '../deps/zod.ts';
import { SLUG, STATE_ID } from './names.ts';
import { ROUTE_PATH } from './route-match.ts';

export const FLOWS_FILE = 'flows.json';
export const MAX_FLOWS = 100;

/** A draft, and one of its states; no state means the draft's default one. */
export const LinkTargetSchema = z.strictObject({
  draft: z.string().regex(SLUG),
  state: z.string().regex(STATE_ID).optional(),
});
export type LinkTarget = Zod.infer<typeof LinkTargetSchema>;

export const MAX_ROUTES = 100;

export const RouteSchema = z.strictObject({
  path: z.string().max(200).regex(ROUTE_PATH),
  to: LinkTargetSchema,
});
export type Route = Zod.infer<typeof RouteSchema>;

export { cutAddress, matchRoute, ROUTE_PATH } from './route-match.ts';

export const FlowSchema = z.strictObject({
  id: z.string().regex(SLUG),
  name: z.string().min(1).max(80),
  start: LinkTargetSchema,
  // The screens of its addresses; a flow written before has none.
  routes: z
    .array(RouteSchema)
    .max(MAX_ROUTES)
    .refine(
      (routes) => new Set(routes.map((route) => route.path)).size === routes.length,
      'a path stands once in a flow',
    )
    .default([]),
});
export type Flow = Zod.infer<typeof FlowSchema>;

export const FlowsFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  flows: z.array(FlowSchema).max(MAX_FLOWS),
});
export type FlowsFile = Zod.infer<typeof FlowsFileSchema>;
