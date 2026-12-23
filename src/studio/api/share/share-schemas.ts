// Sharing a draft with a link: the shapes of its routes and of the `sharing` event. The types are in
// `src/shared/values/share.ts`; what the host types is cleaned here, where it comes in.

import { SLUG, STATE_ID, z } from '../../../shared/index.ts';
import { NameSchema } from '../../door/room/messages.ts';

const GuestViewSchema = z.strictObject({
  id: z.string(),
  name: z.string(),
  tone: z.number().int(),
  state: z.enum(['waiting', 'here', 'away', 'blocked']),
});

/** GET `/api/v1/share`, and the `sharing` event: never a link, a code or a key. */
export const SharingViewSchema = z.discriminatedUnion('on', [
  z.strictObject({ on: z.literal(false) }),
  z.strictObject({
    on: z.literal(true),
    slug: z.string(),
    title: z.string(),
    since: z.string(),
    ready: z.boolean(),
    host: z.string(),
    guests: z.array(GuestViewSchema),
  }),
]);

/** GET `/api/v1/share/tool`: the tunnel's program on this machine, and how to install it. */
export const ToolViewSchema = z.strictObject({
  found: z.strictObject({ path: z.string(), version: z.string() }).nullable(),
  system: z.enum(['windows', 'mac', 'debian', 'linux']),
  commands: z.array(
    z.strictObject({ system: z.enum(['windows', 'mac', 'debian']), command: z.string() }),
  ),
  downloads: z.string(),
});

/** A guest's link and code: only the answer to the click that made them holds them. */
export const GuestPassSchema = z.strictObject({
  id: z.string(),
  link: z.string(),
  code: z.string(),
});

/** DELETE `/api/v1/share`: whether a sharing was on. */
export const StoppedSchema = z.strictObject({ stopped: z.boolean() });

/** What the host has on screen; whether the version has that state and option is the draft's to say. */
export const StartSharingSchema = z.strictObject({
  slug: z.string().regex(SLUG),
  show: z.strictObject({
    version: z.number().int().min(1),
    state: z.string().regex(STATE_ID),
    choice: z.record(z.string(), z.string()),
    width: z.number().int(),
    cards: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  }),
});

/** The host's name, or a guest's. */
export const PersonNameSchema = z.strictObject({ name: NameSchema });

/** A guest's id is the door's own word for them. */
export const GuestParams = z.strictObject({ id: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/) });
