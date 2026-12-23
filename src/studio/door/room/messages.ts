// What may be said in the room, held to its shape: a value is one out of a list or in a range, an
// unknown type or field refuses the whole message, and a comment's text is cleaned here, once.

import { type Zod, z } from '../../../shared/deps/zod.ts';
import { MAX_BOX, THING_NAME } from '../../../shared/values/board.ts';
import { ELEMENT_ID, STATE_ID } from '../../../shared/values/names.ts';
import { OPTION_ID, OPTION_VALUE } from '../../../shared/values/options.ts';
import { MAX_LIST_PLACE } from '../../../shared/values/paths.ts';
import { cleanName, cleanText } from '../../../shared/values/said.ts';
import {
  type GuestMessage,
  type HostMessage,
  MAX_COMMENT_TEXT,
  MAX_GUEST_NAME,
} from '../../../shared/values/share.ts';
import { readJson } from '../read-json.ts';

/** Farther than any page or board reaches, in pixels. */
const FAR = 100_000;

const at = z.number().min(-FAR).max(FAR);
const width = z.number().int().min(1).max(MAX_BOX);
const elementId = z.string().max(200).regex(ELEMENT_ID);
export const commentId = z.string().regex(/^[\w-]{1,64}$/);
const text = z
  .string()
  .max(MAX_COMMENT_TEXT)
  .transform(cleanText)
  .refine((cleaned) => cleaned !== '');

/** A person's name, cleaned where it comes in: the host's, a guest's and the one a guest picks. */
export const NameSchema = z
  .string()
  .transform(cleanName)
  .pipe(z.string().min(1).max(MAX_GUEST_NAME));

/** An element and which copy of a list's item. */
export const ElementSchema = z.strictObject({
  id: elementId,
  // A frame that gets a higher number of a copy refuses the whole list of people.
  item: z.number().int().min(0).max(MAX_LIST_PLACE).exactOptional(),
});

const share = z.number().min(0).max(1);
const SpotSchema = z.strictObject({ ...ElementSchema.shape, x: share, y: share });

const PlaceSchema = z.discriminatedUnion('on', [
  z.strictObject({
    on: z.literal('card'),
    width,
    x: at,
    y: at,
    over: SpotSchema.exactOptional(),
  }),
  z.strictObject({ on: z.literal('thing'), name: z.string().regex(THING_NAME), x: at, y: at }),
  z.strictObject({ on: z.literal('board'), x: at, y: at }),
]);

const PointerSchema = z.strictObject({
  type: z.literal('pointer'),
  at: PlaceSchema.nullable(),
  tap: z.literal(true).exactOptional(),
});

const SelectSchema = z.strictObject({
  type: z.literal('select'),
  element: ElementSchema.nullable(),
});

/** Every act but `done`, which is the host's alone and goes through the studio. */
export const GuestActSchema = z.discriminatedUnion('act', [
  z.strictObject({ act: z.literal('add'), text, element: ElementSchema.nullable() }),
  z.strictObject({ act: z.literal('reply'), id: commentId, text }),
  z.strictObject({
    act: z.literal('edit'),
    id: commentId,
    reply: commentId.exactOptional(),
    text,
  }),
  z.strictObject({ act: z.literal('thumb'), id: commentId, on: z.boolean() }),
  z.strictObject({ act: z.literal('remove'), id: commentId, reply: commentId.exactOptional() }),
]);

const ShowSchema = z.strictObject({
  version: z.number().int().min(1),
  state: z.string().regex(STATE_ID),
  choice: z.record(z.string().regex(OPTION_ID), z.string().regex(OPTION_VALUE)),
  width,
  cards: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

const ScrollSchema = z.strictObject({
  type: z.literal('scroll'),
  at: z.strictObject({
    ratio: share,
    anchor: z.strictObject({ id: elementId, share: z.number().min(-1).max(1) }).exactOptional(),
  }),
});

const GuestSchema = z.discriminatedUnion('type', [
  PointerSchema,
  SelectSchema,
  z.strictObject({ type: z.literal('comment'), act: GuestActSchema }),
  z.strictObject({ type: z.literal('name'), name: NameSchema }),
]);

const HostSchema = z.discriminatedUnion('type', [
  PointerSchema,
  SelectSchema,
  z.strictObject({ type: z.literal('show'), show: ShowSchema }),
  ScrollSchema,
]);

const readAs =
  <T>(schema: Zod.ZodType<T>) =>
  (said: string): T | null => {
    const read = schema.safeParse(readJson(said));
    return read.success ? read.data : null;
  };

/** `null` for what a guest may not say. */
export const guestMessage: (said: string) => GuestMessage | null = readAs(GuestSchema);
export const hostMessage: (said: string) => HostMessage | null = readAs(HostSchema);
