// A draft's comments on disk: `<slug>.json` in a folder of kitvas's data folder, never in the
// project, so a guest's words stay where no command and no tool of Claude reads them.

import { readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { type DraftStore, loadDraft } from '../../../drafts/index.ts';
import { KitvasError, type Zod, z } from '../../../shared/index.ts';
import { writeWhole } from '../../run/state-file.ts';

const said = {
  id: z.string(),
  /** The person's id in that sharing: it never leaves the file. */
  who: z.string(),
  by: z.string(),
  tone: z.number().int(),
  at: z.string(),
  text: z.string(),
  edited: z.boolean(),
};

const ReplySchema = z.strictObject(said);

const CommentSchema = z.strictObject({
  ...said,
  /** The version it was written on: `element` is named as that one named it at `at`. */
  version: z.number().int().min(1),
  element: z.string().nullable(),
  /** Which copy of a list's item; none for the first, and in a file written before copies were kept. */
  item: z.number().int().min(0).exactOptional(),
  done: z.boolean(),
  thumbs: z.array(z.string()),
  replies: z.array(ReplySchema),
});

const CommentsFileSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** The draft's own, so a later draft of the same name does not take these over. */
  createdAt: z.string(),
  comments: z.array(CommentSchema),
});

export type Reply = Zod.infer<typeof ReplySchema>;
export type Comment = Zod.infer<typeof CommentSchema>;

const fileOf = (dir: string, slug: string): string => join(dir, `${slug}.json`);

/**
 * `undefined` only where there is no file. One that cannot be read (another program may hold it for
 * a moment) or is no comments file throws: taken for none, the next comment is written over what the
 * person has.
 */
function kept(dir: string, slug: string): Zod.infer<typeof CommentsFileSchema> | undefined {
  let text: string;
  try {
    text = readFileSync(fileOf(dir, slug), 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  return CommentsFileSchema.parse(JSON.parse(text));
}

/** The comments of the draft made at `createdAt`, the oldest first. */
export function readComments(dir: string, slug: string, createdAt: string): Comment[] {
  const file = kept(dir, slug);
  return file?.createdAt === createdAt ? file.comments : [];
}

export function writeComments(
  dir: string,
  slug: string,
  createdAt: string,
  comments: readonly Comment[],
): void {
  writeWhole(fileOf(dir, slug), { schemaVersion: 1, createdAt, comments });
}

/**
 * For a purge, before it: the file goes, unless it is the one of a draft of that name that lives.
 * DRAFT_LOCKED when it cannot go.
 */
export function dropComments(dir: string, drafts: DraftStore, slug: string): void {
  try {
    const { createdAt } = loadDraft(drafts, slug);
    if (kept(dir, slug)?.createdAt === createdAt) return;
  } catch (error) {
    // A living draft or a file that does not read may belong together: the file stays.
    if (!(error instanceof KitvasError && error.code === 'DRAFT_NOT_FOUND')) return;
  }
  try {
    rmSync(fileOf(dir, slug), { force: true });
  } catch {
    throw new KitvasError('DRAFT_LOCKED', { slug });
  }
}
