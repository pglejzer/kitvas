// The modules of the original of a rework: a card, a list row, a buy panel. Found in the live page at
// the capture, by structure, boxes and computed styles, each with a picture in `before/modules/` and
// its measures. `rework pattern` keeps one as a pattern of the project.

import { type Zod, z } from '../../../shared/index.ts';

export const MODULES_MAX = 20;
export const PARTS_MAX = 24;

/** A size in whole px. */
const px = z.number().int().min(0);
const count = z.number().int().min(1);
const colour = z.string().regex(/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/);

export const ModuleMeasuresSchema = z.strictObject({
  /** Width and height. */
  size: z.tuple([px, px]),
  /** Top, right, bottom, left. */
  padding: z.tuple([px, px, px, px]),
  /** Between rows and between columns, as its layout sets it. */
  gap: z.tuple([px, px]),
  layout: z.enum(['block', 'row', 'column', 'grid']),
  ground: colour.nullable(),
  /** `1px solid #cccccc`, or with the side's name before each when the sides differ. */
  border: z.string().nullable(),
  radius: px,
  shadow: z.string().nullable(),
  /** What it holds, in reading order. */
  parts: z
    .array(
      z.strictObject({
        kind: z.enum(['heading', 'text', 'action', 'picture', 'field']),
        size: z.tuple([px, px]),
        fontSize: px.optional(),
        weight: z.number().int().optional(),
        colour: colour.optional(),
      }),
    )
    .max(PARTS_MAX),
  /** A repeated module only: how many stand in a row, and the space between rows and columns. */
  columns: count.optional(),
  between: z.tuple([px, px]).optional(),
});
export type ModuleMeasures = Zod.infer<typeof ModuleMeasuresSchema>;

export const PageModuleSchema = z.strictObject({
  id: z.string().regex(/^module-\d+$/),
  kind: z.enum(['repeated', 'single']),
  /** How many of it the page shows; 1 for a single one. */
  count,
  /** The heading it stands under, else its own first words. */
  near: z.string(),
  /** Its picture, relative to `before/`. */
  picture: z.string().regex(/^modules\/module-\d+\.png$/),
  measures: ModuleMeasuresSchema,
});
export type PageModule = Zod.infer<typeof PageModuleSchema>;

/** `before/modules.json`, down the page. */
export const PageModulesSchema = z.strictObject({
  modules: z.array(PageModuleSchema).max(MODULES_MAX),
});
