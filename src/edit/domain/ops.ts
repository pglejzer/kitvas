// The editor's operations on a draft's source: a small closed set, each with an exact inverse
// (spec 4a, decision 5). An operation names the element by its id and carries the value the
// person saw before the change, so a write on a file someone else changed can tell whether the
// same place still holds that value (decision 7), and undo is the inverse sent the same way.
// Here are the schemas and their types; the patterns and limits they are built from are in
// `op-limits.ts`, and what an op does without its schema in `op-kinds.ts`. This file re-exports
// both, so the rest of `src/` imports the ops from here alone.

import {
  HOME_GAP,
  HOME_NAME,
  isReadValue,
  MAX_BOX,
  MAX_CHILD_SLOT,
  MAX_EXPRESSION,
  MAX_HOME_NAMES,
  MAX_LIST_DEPTH,
  MAX_LIST_PLACE,
  MAX_PLACE,
  MAX_READ_SEGMENTS,
  MAX_READS,
  MAX_RECORDS,
  OPTION_ID,
  OPTION_VALUE,
  READ_SEGMENT,
  type ReadValue,
  ROW_KEY,
  SLOT_NAME,
  SPREAD_SLOT,
  THING_NAME,
  type Zod,
  z,
} from '../../shared/index.ts';
import {
  CLASS_NAME,
  COMPONENT_TAG,
  CSS_PROPERTY,
  DRAFT_SLUG,
  EDIT_FILE,
  ELEMENT_ID,
  HASH,
  MAX_BREAKPOINT,
  MAX_FILE,
  MAX_HUNK,
  MAX_RAW,
  MAX_SOURCE,
  MAX_TEXT,
  PLACES,
  PROP_NAME,
  SECTION,
  STYLE_STATES,
  TOKEN_VAR,
  UTILITY,
} from './op-limits.ts';

export * from './op-kinds.ts';
export * from './op-limits.ts';

export const ElementIdSchema = z.string().max(200).regex(ELEMENT_ID);

/**
 * Where a style edit applies (spec 4c, goal 1). `width`: from this breakpoint up (a kit breakpoint,
 * `@media (min-width: <width>px)`), `null` for all widths. `state`: `null` for the resting state.
 * `option` (ADR 0082): one value of one of the version's options, the block
 * `[data-opt-<id>="<value>"] &`; `null` for every option. A context written before options has no
 * such field and reads as `null`. An op without a context is the base, as in 4a.
 */
export const StyleContextSchema = z.strictObject({
  width: z.number().int().min(1).max(MAX_BREAKPOINT).nullable(),
  state: z.enum(STYLE_STATES).nullable(),
  option: z
    .strictObject({ id: z.string().regex(OPTION_ID), value: z.string().regex(OPTION_VALUE) })
    .nullable()
    .default(null),
});
export type StyleContext = Zod.infer<typeof StyleContextSchema>;
/** The option value a context names (ADR 0082). */
export type ContextOption = NonNullable<StyleContext['option']>;
/** The place of an item in a `.map`: 0 for the first rendered element of that id. */
const ItemSchema = z.number().int().min(0).max(MAX_LIST_PLACE);
/** A copy's place in each `.map` around its element, outer first (ADR 0060). */
const PathSchema = z.array(ItemSchema).max(MAX_LIST_DEPTH);

/** A literal prop value: `name="v"`, `name={3}`, `name` (true) or `name={false}`. */
export const PropValueSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('string'), value: z.string().max(MAX_TEXT) }),
  z.strictObject({ kind: z.literal('number'), value: z.number().finite() }),
  z.strictObject({ kind: z.literal('boolean'), value: z.boolean() }),
]);

/**
 * A style value: a kit token, written `var(--kit-…)`; or a raw value the person typed, written as
 * typed and followed by the off-kit marker (decision 3). A raw value has no `;`, `{`, `}`, `/*`.
 * `mark: false`: a value someone wrote without the marker (`display: flex`, `padding: 12px`), so a
 * `before` matches it and its inverse writes it back without one.
 */
export const StyleValueSchema = z.union([
  z.strictObject({ token: z.string().regex(TOKEN_VAR) }),
  z.strictObject({
    raw: z
      .string()
      .trim()
      .min(1)
      .max(MAX_RAW)
      .regex(/^(?!.*\/\*)[^;{}\n\r]+$/),
    mark: z.literal(false).optional(),
  }),
]);

const target = { id: ElementIdSchema };
const HashSchema = z.string().regex(HASH);
const SourceSchema = z.string().min(1).max(MAX_SOURCE);
const place = { anchor: ElementIdSchema, place: z.enum(PLACES) };
/** The names a carried element's page imported from the kit, as they stood (`Thing.home.imported`). */
const ImportedSchema = z.array(z.string().regex(HOME_NAME)).min(1).max(MAX_HOME_NAMES);
/** The subtree as the editor last saw it (`Inspect.hash`); another one there is a conflict. */
const seen = { hash: HashSchema.optional() };
export const SectionSchema = z.string().max(48).regex(SECTION);
const ThingNameSchema = z.string().regex(THING_NAME);
/** A whole world pixel of the board, and a width in pixels (`src/shared/values/board.ts`). */
const WorldSchema = z.number().int().min(-MAX_PLACE).max(MAX_PLACE);
const WidthSchema = z.number().int().min(1).max(MAX_BOX);
/** The whitespace a carried element left its page with, on its side of it (`Thing.home.gap`). */
const GapSchema = z.union([
  z.strictObject({ before: z.string().regex(HOME_GAP) }),
  z.strictObject({ after: z.string().regex(HOME_GAP) }),
]);
const VariantMarkSchema = z.strictObject({
  request: z.string().min(1).max(100),
  index: z.number().int().min(0).max(99),
});
/** A value of one drawn copy, as a literal can write it (`src/shared/values/reads.ts`). */
const ReadValueSchema = z.custom<ReadValue>(isReadValue);
/** A prop's name, or a child's index among its element's children. */
const SlotSchema = z.union([
  z.string().regex(SLOT_NAME),
  z.number().int().min(0).max(MAX_CHILD_SLOT),
]);
const ReadSchema = z.strictObject({
  id: ElementIdSchema,
  slot: SlotSchema,
  value: ReadValueSchema,
});
/** The values of drawn copies' places, by the ids of their elements. */
const ReadsSchema = z.array(ReadSchema).max(MAX_READS);
/** A literal a detached copy holds: at a slot of a read, or at a spread of its tag. */
const RecordedSchema = z.strictObject({
  element: z.number().int().min(0).max(MAX_FILE),
  slot: z.union([SlotSchema, z.string().regex(SPREAD_SLOT)]),
  expression: z.string().min(1).max(MAX_EXPRESSION),
  value: ReadValueSchema,
});
/** The row a drawn copy is in, as the page tells it (`RowEvidence`). */
export const RowEvidenceSchema = z.strictObject({
  key: z.string().regex(ROW_KEY),
  read: z.array(z.string().regex(READ_SEGMENT)).min(1).max(MAX_READ_SEGMENTS),
  caller: ElementIdSchema,
});
const HunkSchema = z.strictObject({
  find: z.string().max(MAX_HUNK),
  replace: z.string().max(MAX_HUNK),
});
const style = {
  ...target,
  className: z.string().regex(CLASS_NAME),
  property: z.string().regex(CSS_PROPERTY),
};

export const EditOpSchema = z.discriminatedUnion('op', [
  /**
   * `before: null`: the prop was not written, and it is inserted right after the prop `after`
   * (`null`: right after the tag name). An existing prop keeps its place; `after` is then only
   * carried for the inverse.
   */
  z.strictObject({
    op: z.literal('setProp'),
    ...target,
    name: z.string().regex(PROP_NAME),
    value: PropValueSchema,
    before: PropValueSchema.nullable(),
    after: z.string().regex(PROP_NAME).nullable(),
  }),
  /** `after`: the prop written just before it (`null`: it is the first), so undo puts it back there. */
  z.strictObject({
    op: z.literal('removeProp'),
    ...target,
    name: z.string().regex(PROP_NAME),
    before: PropValueSchema,
    after: z.string().regex(PROP_NAME).nullable(),
  }),
  /** The element's one plain text child, without its leading and trailing whitespace. */
  z.strictObject({
    op: z.literal('setText'),
    ...target,
    value: z.string().max(MAX_TEXT),
    before: z.string().max(MAX_TEXT),
  }),
  /**
   * In the top-level rule `.className` of the element's section SCSS; `before: null` adds the
   * declaration at the end of the rule. `newRule`: the rule did not exist, and this op creates it at
   * the end of the file.
   */
  z.strictObject({
    op: z.literal('setStyle'),
    ...style,
    value: StyleValueSchema,
    before: StyleValueSchema.nullable(),
    newRule: z.boolean(),
    /**
     * Spec 4c: the declaration goes into the rule's nested block for this context (`@media`,
     * `&:hover`, both). `newBlock`: the op may create that block, when the class's last rule has
     * none for the context.
     */
    context: StyleContextSchema.optional(),
    newBlock: z.boolean().optional(),
  }),
  /** `dropRule`: when the rule's body is empty afterwards, the rule goes too (the inverse of `newRule`). */
  z.strictObject({
    op: z.literal('removeStyle'),
    ...style,
    before: StyleValueSchema,
    dropRule: z.boolean(),
    /** Spec 4c: from the context's block; `dropBlock`: the block goes when its body is empty. */
    context: StyleContextSchema.optional(),
    dropBlock: z.boolean().optional(),
  }),
  /**
   * Spec 4c, Tailwind drafts: one utility class in the element's literal `className`. `before: null`
   * adds `value` at the end; `value: null` removes `before`; both set swaps `before` for `value` in
   * its place.
   */
  z.strictObject({
    op: z.literal('setUtility'),
    ...target,
    value: z.string().regex(UTILITY).nullable(),
    before: z.string().regex(UTILITY).nullable(),
  }),
  /** Writes `className="…"` on an element that has no `className` (decision 3). */
  z.strictObject({ op: z.literal('addClass'), ...target, className: z.string().regex(CLASS_NAME) }),
  /** The inverse of `addClass`: removes `className="<className>"` only when it is exactly that. */
  z.strictObject({
    op: z.literal('removeClass'),
    ...target,
    className: z.string().regex(CLASS_NAME),
  }),
  // Structure (spec 4b, decision 2). Their inverses are made by the server (decision 4).
  /**
   * The element and its subtree to `place` of `anchor`, in its file or another section's, with
   * what it reads (plan 31). `path` (ADR 0060), into another file: the copy grabbed of each
   * `.map` around the element, outer first. That copy alone leaves (its array's entry goes, or
   * nothing when it cannot leave alone) and its item comes along; or, put back into the `.map`
   * that renders it, its entry comes back at that place. `gap` (Put back, plan 31): the
   * whitespace the element left with, written again on its side of the element at the place.
   * `imported` (Put back): the names the kit import held there, where a name comes back.
   * `around` (into a thing, plan 47): the values the copy the person pressed had in its ancestors'
   * places, for those of the skeleton it stands in that read a name the thing cannot bind.
   */
  z.strictObject({
    op: z.literal('moveElement'),
    ...target,
    ...place,
    ...seen,
    path: PathSchema.optional(),
    gap: GapSchema.optional(),
    imported: ImportedSchema.optional(),
    around: ReadsSchema.optional(),
  }),
  /**
   * Exactly one of `source`, one element or one fragment as JSX that may name kit components and
   * literals (paste, the palette), and `of`, the element a copy is of, which the server reads as
   * it stands, of any length, with its file as `from`.
   */
  z.strictObject({
    op: z.literal('insertElement'),
    ...place,
    source: SourceSchema.optional(),
    of: ElementIdSchema.optional(),
    /**
     * The TSX file a copied or cut subtree came from: its class rules come along (task B4), and
     * what it reads there (plan 31); `path` names the copy of each `.map` around it there.
     */
    from: z.string().regex(EDIT_FILE).optional(),
    path: PathSchema.optional(),
    /**
     * With `of`, a copy of one drawn copy of it (a part of a list row): each place that reads a
     * name the target cannot bind is written as the value `reads` give for it, and the thing the
     * copy goes into remembers them (`Thing.origin`).
     */
    detached: z.strictObject({ reads: ReadsSchema }).optional(),
    /** As `moveElement`'s: the reads of the ancestors of `of`. */
    around: ReadsSchema.optional(),
  }),
  z.strictObject({ op: z.literal('removeElement'), ...target, ...seen }),
  /**
   * The siblings from `first` to `last` (the same parent, in order) inside a new element whose
   * opening tag is `open` (`<Stack direction="row">`); its closing tag follows from the name.
   */
  z.strictObject({
    op: z.literal('wrapElements'),
    first: ElementIdSchema,
    last: ElementIdSchema,
    open: z.string().min(3).max(2_000),
    ...seen,
  }),
  /** The element replaced by its children; a lone root's children go into a fragment. */
  z.strictObject({ op: z.literal('unwrapElement'), ...target, ...seen }),
  /** Another kit component in the element's place, with the props both have, and its children. */
  z.strictObject({
    op: z.literal('replaceTag'),
    ...target,
    tag: z.string().max(80).regex(COMPONENT_TAG),
    ...seen,
  }),
  /**
   * The element's whole source swapped for exactly one of `source` (paste over, history, a lock's
   * Restore) and the source of the element `of` as it stands (Put back of a detached copy, of any
   * length). `restore` (Put back): each literal still equal to its value gets its expression back
   * first.
   */
  z.strictObject({
    op: z.literal('replaceElement'),
    ...target,
    source: SourceSchema.optional(),
    of: ElementIdSchema.optional(),
    ...seen,
    restore: z.array(RecordedSchema).max(MAX_RECORDS).optional(),
  }),
  /** The element as it was when the session started (the previous version), via the rename log. */
  z.strictObject({ op: z.literal('resetElement'), ...target, ...seen }),
  /** Sections of the layout; `after: null` puts the section first. */
  z.strictObject({
    op: z.literal('moveSection'),
    section: SectionSchema,
    after: SectionSchema.nullable(),
  }),
  /** A section of another draft with the same kit, copied with a free id. */
  z.strictObject({
    op: z.literal('insertSection'),
    from: z.strictObject({ slug: z.string().regex(DRAFT_SLUG), section: SectionSchema }),
    after: SectionSchema.nullable(),
  }),
  z.strictObject({ op: z.literal('removeSection'), section: SectionSchema }),
  // The board (plan 30): the things a version keeps beside its page. Server-made inverses.
  /** A thing with an empty root: its two files and its place in `board/things.json`. */
  z.strictObject({
    op: z.literal('addThing'),
    name: ThingNameSchema,
    x: WorldSchema,
    y: WorldSchema,
    box: WidthSchema,
    card: WidthSchema,
    /**
     * Where its element stood in the page (Put back), the copy of its lists (`path`), and the
     * whitespace it left with and the names of the kit import there (`gap` and `imported`,
     * which the server writes in the request that carries it).
     */
    home: z
      .strictObject({
        ...place,
        path: PathSchema.optional(),
        gap: GapSchema.optional(),
        imported: ImportedSchema.optional(),
      })
      .optional(),
    /** The Claude variant it shows. */
    variant: VariantMarkSchema.optional(),
    /** Its box hugs what it holds (a component from the palette). */
    fit: z.literal(true).optional(),
  }),
  /** Where a thing lies; the board file only. */
  z.strictObject({
    op: z.literal('placeThing'),
    name: ThingNameSchema,
    x: WorldSchema,
    y: WorldSchema,
  }),
  /** A thing's two files and its place in the board file go. */
  z.strictObject({ op: z.literal('removeThing'), name: ThingNameSchema }),
  /** A thing loses its variant mark; the board file only. */
  z.strictObject({ op: z.literal('unmarkThing'), name: ThingNameSchema }),
  // Data lists (spec 4c, goal 9; ADR 0065): `id` is the root element a `.map` callback returns,
  // `item` which array element. Server-made inverses. `path`: the copy's place in each `.map`
  // around the element, outer first (ADR 0060); with it the op is for the innermost list of that
  // copy (the features of one plan) and `item` is the path's last place, for the change list.
  /**
   * The array element at `item` to index `to` (the others shift). `toPath`, with `path` and as
   * long: where the item goes. Places before the last that differ name the same list of another
   * parent: the item leaves its array and stands in that one at `toPath`'s last place, counted
   * among that array's items as they are; `to` is then that place.
   */
  z.strictObject({
    op: z.literal('moveItem'),
    ...target,
    item: ItemSchema,
    to: ItemSchema,
    path: PathSchema.optional(),
    toPath: PathSchema.optional(),
  }),
  /** A copy of the array element at `item`, right after it. */
  z.strictObject({
    op: z.literal('duplicateItem'),
    ...target,
    item: ItemSchema,
    path: PathSchema.optional(),
  }),
  z.strictObject({
    op: z.literal('removeItem'),
    ...target,
    item: ItemSchema,
    path: PathSchema.optional(),
  }),
  /** The string literal field the element's text reads (`{plan.title}`) of the item at `item`. */
  z.strictObject({
    op: z.literal('setItemText'),
    ...target,
    item: ItemSchema,
    value: z.string().max(MAX_TEXT),
    before: z.string().max(MAX_TEXT),
    /**
     * ADR 0060: the copy's place in each `.map` around the element, outer first (`[]` in none).
     * With it the op writes the one string literal of the file that renders `before` in that copy
     * (a branch of a condition, a field of the item, of an outer item's list too), in its own
     * quotes; `item` is then the last place, for the change list.
     */
    path: PathSchema.optional(),
  }),
  /**
   * ADR 0072, "This item": the element's `className` gets its style class's modifier named by
   * the list's key (`plans__card--${plan.id}`), once. `className` is the class that makes for the
   * copy at `path` (`plans__card--pro`, as the inspect's `itemScope` says); another one is a
   * conflict. A `className` that gives the modifier already is left alone. Server-made inverse.
   */
  z.strictObject({
    op: z.literal('addItemClass'),
    ...target,
    path: PathSchema,
    className: z.string().regex(CLASS_NAME),
    /** The row the copy is in, as the page read it, for a part drawn by a list of another file. */
    row: RowEvidenceSchema.optional(),
  }),
  /**
   * Server-made inverses (decision 4). `patch`: each hunk's `find` occurs exactly once in the
   * file and becomes `replace`; anything else is a conflict. `file`: the whole file becomes
   * `text` (`null` removes it) when its text hashes to `before` (`null`: it must not exist).
   */
  z.strictObject({
    op: z.literal('patch'),
    file: z.string().regex(EDIT_FILE),
    hunks: z.array(HunkSchema).min(1).max(50),
  }),
  z.strictObject({
    op: z.literal('file'),
    file: z.string().regex(EDIT_FILE),
    text: z.string().max(MAX_FILE).nullable(),
    before: HashSchema.nullable(),
  }),
]);

export type PropValue = Zod.infer<typeof PropValueSchema>;
export type StyleValue = Zod.infer<typeof StyleValueSchema>;
export type EditOp = Zod.infer<typeof EditOpSchema>;
export type EditOpKind = EditOp['op'];
export type Hunk = Zod.infer<typeof HunkSchema>;
/** The ops of 4a: one element, one value, an inverse the client can make itself. */
export type SimpleOp = Extract<
  EditOp,
  {
    op:
      | 'setProp'
      | 'removeProp'
      | 'setText'
      | 'setStyle'
      | 'removeStyle'
      | 'addClass'
      | 'removeClass'
      | 'setUtility';
  }
>;
/** ADR 0072: one list item's class. Not a 4a op (its inverse is server-made), nor a 4b shape op. */
export type ItemClassOp = Extract<EditOp, { op: 'addItemClass' }>;
/** The ops of 4b: structure, sections, and the server-made inverses. */
export type StructuralOp = Exclude<EditOp, SimpleOp | ItemClassOp>;
