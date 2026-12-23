// Links and flows (flows design): the shapes of the links routes, the flows list and the `flows`
// event. The files are `<draft>/links.json` and `.kitvas/flows.json`.

import { ELEMENT_ID } from '../../../edit/index.ts';
import {
  FlowSchema,
  LinkTargetSchema,
  RouteSchema,
  SLUG,
  type Zod,
  z,
} from '../../../shared/index.ts';

/** One link of a draft: `element` is its id in the latest version, else the id it was stored under. */
export const LinkRowSchema = z.strictObject({
  element: z.string(),
  to: LinkTargetSchema,
  problem: z.enum(['element', 'draft', 'state']).nullable(),
});

/** A draft a link can lead to, with the states the picker offers. */
export const LinkChoiceSchema = z.strictObject({
  slug: z.string().regex(SLUG),
  title: z.string().nullable(),
  states: z.array(z.strictObject({ id: z.string(), label: z.string() })),
  default: z.string(),
});

/** GET `/api/v1/drafts/{slug}/links`: the draft's links, and every screen or rework draft. */
export const DraftLinksSchema = z.strictObject({
  links: z.array(LinkRowSchema),
  targets: z.array(LinkChoiceSchema),
});
export type DraftLinks = Zod.infer<typeof DraftLinksSchema>;

/** POST `/api/v1/drafts/{slug}/links`: `to` null removes the element's link. */
export const SetLinkRequestSchema = z.strictObject({
  element: z.string().max(200).regex(ELEMENT_ID),
  to: LinkTargetSchema.nullable(),
});
export type SetLinkRequest = Zod.infer<typeof SetLinkRequestSchema>;

/** What a set answers: the target the element led to before, and the links now. */
export const LinkSetSchema = z.strictObject({
  before: LinkTargetSchema.nullable(),
  links: z.array(LinkRowSchema),
});
export type LinkSet = Zod.infer<typeof LinkSetSchema>;

/** `drafts`: the slugs the flow holds. */
export const FlowListSchema = z.strictObject({
  flows: z.array(
    FlowSchema.extend({
      screens: z.number().int(),
      broken: z.number().int(),
      drafts: z.array(z.string()),
    }),
  ),
});
export type FlowList = Zod.infer<typeof FlowListSchema>;

export const FlowParams = z.strictObject({ id: z.string().regex(SLUG) });

const FlowName = z.string().trim().min(1).max(80);

/** POST `/api/v1/flows`: the id is made from the name. */
export const NewFlowRequestSchema = z.strictObject({ name: FlowName, start: LinkTargetSchema });
export const UpdateFlowRequestSchema = z.strictObject({
  name: FlowName.optional(),
  start: LinkTargetSchema.optional(),
});
/** `to` null removes the address; `was` is the address before, for a rename. */
export const SetRouteRequestSchema = z.strictObject({
  path: RouteSchema.shape.path,
  to: LinkTargetSchema.nullable(),
  was: RouteSchema.shape.path.optional(),
});

export const FlowAnswerSchema = z.strictObject({ flow: FlowSchema });
export const RouteSetSchema = z.strictObject({
  flow: FlowSchema,
  before: LinkTargetSchema.nullable(),
});
export const FlowRemovedSchema = z.strictObject({ id: z.string() });

/** GET `/api/v1/flows/{id}`: the flow and its map (`flowMap` of the drafts module). */
export const FlowDetailSchema = z.strictObject({
  flow: FlowSchema,
  map: z.strictObject({
    screens: z.array(
      z.strictObject({
        draft: z.string(),
        title: z.string(),
        paths: z.array(z.strictObject({ path: z.string(), state: z.string().nullable() })),
        problem: z.enum(['draft', 'state']).nullable(),
        /** The card picture of the latest version; null when it has none. */
        picture: z.string().nullable(),
      }),
    ),
    leads: z.array(
      z.strictObject({
        from: z.string(),
        to: z.string(),
        by: z.enum(['link', 'address']),
        at: z.string(),
      }),
    ),
    missing: z.array(z.strictObject({ path: z.string(), from: z.array(z.string()) })),
    unreached: z.array(z.string()),
  }),
});
export type FlowDetail = Zod.infer<typeof FlowDetailSchema>;

/** The `flows` event: a draft's links changed, or `.kitvas/flows.json` did (`slug` null). */
export const FlowsEventSchema = z.strictObject({ slug: z.string().regex(SLUG).nullable() });
