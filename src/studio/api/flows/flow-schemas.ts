// Links and flows (flows design): the shapes of the links routes, the flows list and the `flows`
// event. The files are `<draft>/links.json` and `.kitvas/flows.json`.

import { ELEMENT_ID } from '../../../edit/index.ts';
import { FlowSchema, LinkTargetSchema, SLUG, type Zod, z } from '../../../shared/index.ts';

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

export const FlowListSchema = z.strictObject({
  flows: z.array(FlowSchema.extend({ screens: z.number().int(), broken: z.number().int() })),
});

/** The `flows` event: a draft's links changed, or `.kitvas/flows.json` did (`slug` null). */
export const FlowsEventSchema = z.strictObject({ slug: z.string().regex(SLUG).nullable() });
