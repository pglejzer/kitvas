// Links from an element to another draft (flows design, "Links"). They live in `<draft>/links.json`,
// beside `notes.json`, and follow their element to later versions through the rename log. Pure: no
// files here; `app/links/links.ts` reads and writes them.

import { LinkTargetSchema, type Zod, z } from '../../shared/index.ts';
import { ELEMENT_PATTERN } from './notes.ts';

export const LINKS_FILE = 'links.json';
export const MAX_LINKS = 200;

export const DraftLinkSchema = z.strictObject({
  /** The element as it was named on `version`. */
  element: z.string().max(200).regex(ELEMENT_PATTERN),
  /** The version it was made or last moved on. */
  version: z.number().int().min(1),
  /** ISO date and time. */
  at: z.string().min(1).max(40),
  to: LinkTargetSchema,
});
export type DraftLink = Zod.infer<typeof DraftLinkSchema>;

export const LinksFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  links: z.array(DraftLinkSchema).max(MAX_LINKS),
});
export type LinksFile = Zod.infer<typeof LinksFileSchema>;
