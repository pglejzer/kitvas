// What an AI tool can read and change for a person's message: the shapes of the routes in
// `change-routes.ts` and of the event `change`. `kitvas request change | kit` reads them too.

import { type EditOp, ELEMENT_ID, MAX_HUNK, SectionSchema } from '../../../edit/index.ts';
import { ComponentSchema } from '../../../kit/index.ts';
import { LinkTargetSchema, RouteSchema, SLUG, type Zod, z } from '../../../shared/index.ts';
import type { EditOutcome } from '../edit/edit-schemas.ts';

const Element = z.string().max(200).regex(ELEMENT_ID);

/** The largest change as sent: a few source files written again. */
export const MAX_CHANGE_BYTES = 512 * 1024;

const HunkSchema = z.strictObject({
  /** Stands exactly once in the file. */
  find: z.string().min(1).max(MAX_HUNK),
  replace: z.string().max(MAX_HUNK),
});

/** POST `/api/v1/requests/{id}/change`: at least one of the four. */
export const ChangeRequestSchema = z
  .strictObject({
    /** Only files named in the message's `sources`. */
    files: z
      .array(
        z.strictObject({
          file: z.string().min(1).max(200),
          hunks: z.array(HunkSchema).min(1).max(50),
        }),
      )
      .min(1)
      .max(20)
      .optional(),
    /** Where an element leads; `to` null takes the link away. */
    links: z
      .array(z.strictObject({ element: Element, to: LinkTargetSchema.nullable() }))
      .min(1)
      .max(50)
      .optional(),
    /** The screen of an address of a flow; `to` null takes the address away. */
    routes: z
      .array(
        z.strictObject({
          flow: z.string().regex(SLUG),
          path: RouteSchema.shape.path,
          to: LinkTargetSchema.nullable(),
        }),
      )
      .min(1)
      .max(50)
      .optional(),
    /** Sections moved, before the files; `after` null puts the section first. */
    order: z
      .array(z.strictObject({ section: SectionSchema, after: SectionSchema.nullable() }))
      .min(1)
      .max(20)
      .optional(),
  })
  .refine((change) => Object.keys(change).length > 0, 'needs files, links, routes or order');
export type ChangeRequest = Zod.infer<typeof ChangeRequestSchema>;

/** Something the change made wrong: `element` and `width` when the check knows them. */
const ChangeFindingSchema = z.strictObject({
  rule: z.string().max(80),
  message: z.string().max(1_000),
  element: z.string().max(200).nullable(),
  width: z.number().int().min(1).nullable(),
});
export type ChangeFinding = Zod.infer<typeof ChangeFindingSchema>;

/** `applied: false`: nothing was written, and `reason` says why in words. */
export const ChangeAnswerSchema = z.strictObject({
  applied: z.boolean(),
  reason: z.string().nullable(),
  /** What is wrong now and was not before the change. */
  findings: z.array(ChangeFindingSchema),
});
export type ChangeAnswer = Zod.infer<typeof ChangeAnswerSchema>;

/** POST `/api/v1/requests/{id}/measured`: what the page that asked measured after a change. */
export const MeasuredSchema = z.strictObject({ findings: z.array(ChangeFindingSchema).max(20) });

/** POST `/api/v1/requests/{id}/decide`: Keep, or Undo with `keep: false`. */
export const DecideSchema = z.strictObject({ keep: z.boolean() });
export const DecidedSchema = z.strictObject({ decision: z.enum(['kept', 'undone']) });

/** GET `/api/v1/requests/{id}/kit`: the draft's kit in short, or with `?name=` one component. */
export const RequestKitSchema = z.union([
  z.strictObject({
    components: z.array(
      z.strictObject({ name: z.string(), category: z.string(), description: z.string() }),
    ),
    icons: z.array(z.string()),
    /** By group: the name with its value. */
    tokens: z.record(z.string(), z.record(z.string(), z.string())),
  }),
  z.strictObject({ component: ComponentSchema }),
]);
export type RequestKit = Zod.infer<typeof RequestKitSchema>;

/** Event `change`: a message changed the draft's files, or its change was put back (`undo`). */
export type ChangeEvent = {
  slug: string;
  request: string;
  /** The page that asked: it takes the change into its own history. */
  tab: string | null;
  undo: boolean;
  /** The first change of its message: later ones belong to the same undo step. */
  first: boolean;
  ops: EditOp[];
  outcome: Extract<EditOutcome, { outcome: 'applied' }>;
};
