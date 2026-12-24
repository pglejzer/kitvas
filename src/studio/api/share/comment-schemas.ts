// The comments of a draft as the host's page reads and writes them, and the `comments` event.

import { z } from '../../../shared/index.ts';
import { commentId, ElementSchema, GuestActSchema } from '../../door/room/messages.ts';

/** What a guest may do, and `done`, which is the host's alone. */
export const CommentActSchema = z.union([
  GuestActSchema,
  z.strictObject({ act: z.literal('done'), id: commentId, done: z.boolean() }),
]);

const said = {
  id: z.string(),
  by: z.string(),
  tone: z.number().int(),
  mine: z.boolean(),
  at: z.string(),
  text: z.string(),
  edited: z.boolean(),
};

export const CommentsSchema = z.strictObject({
  comments: z.array(
    z.strictObject({
      ...said,
      element: ElementSchema.nullable(),
      gone: z.boolean(),
      done: z.boolean(),
      thumbs: z.strictObject({ count: z.number().int(), mine: z.boolean() }),
      replies: z.array(z.strictObject(said)),
    }),
  ),
});

/** The `comments` event: which draft's changed, never what they say. */
export const CommentsEventSchema = z.strictObject({ slug: z.string() });
