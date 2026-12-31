// The widths at which a live page changes its layout, and what changes there: what the walk through
// the widths (`playwright-widths.ts`) reads, how two reads are compared, and the shape of
// `widths.json`. Only values that jump make a change (shown or not, `position`, `flex-direction`, the
// number of grid columns, the ground); a size that grows with the window never does.

import { type Zod, z } from '../../../shared/index.ts';
import { cssValue, PageTextSchema } from './scan-facts.ts';

/** The widths of a page that are kept, those with the most changed elements. */
export const WIDTHS_MAX = 6;
/** The changes told of each width, the largest elements first. */
export const CHANGES_MAX = 12;

export const LAYOUT_KINDS = [
  'heading',
  'button',
  'link',
  'field',
  'image',
  'header',
  'nav',
  'main',
  'footer',
  'aside',
  /** Any other element that arranges two or more of these. */
  'box',
] as const;

/** One element of the page as it stands at one width. */
export type SeenElement = {
  /** The mark the walk gave it: the same at every width, until the page draws it anew. */
  id: string;
  kind: (typeof LAYOUT_KINDS)[number];
  text: string;
  shown: boolean;
  position: string;
  /** `flex-direction`; `column` for what is no flex box. */
  direction: string;
  /** Grid columns; 1 for what is no grid. */
  columns: number;
  ground: string;
  /** The size of its type. */
  type: string;
  /** In px²; 0 when it is not shown. */
  area: number;
};

const LayoutChangeSchema = z.strictObject({
  change: z.enum(['shown', 'hidden', 'position', 'direction', 'columns', 'ground']),
  kind: z.enum(LAYOUT_KINDS),
  text: PageTextSchema,
  before: cssValue,
  after: cssValue,
  type: z.strictObject({ before: cssValue, after: cssValue }),
});
export type LayoutChange = Zod.infer<typeof LayoutChangeSchema>;

const LayoutWidthSchema = z.strictObject({
  /** The first pixel of the new layout. */
  width: z.number().int(),
  changes: z.array(LayoutChangeSchema).min(1).max(CHANGES_MAX),
});
export type LayoutWidth = Zod.infer<typeof LayoutWidthSchema>;

/** `widths.json`, ascending by width; an empty list is a page that changes at none. */
export const LayoutWidthsSchema = z.strictObject({
  widths: z.array(LayoutWidthSchema).max(WIDTHS_MAX),
});

type Difference = Pick<LayoutChange, 'change' | 'before' | 'after'>;

const visibility = ({ shown, position }: SeenElement): string => {
  if (!shown) return 'hidden';
  return position === 'static' ? 'shown' : `shown, ${position}`;
};

function differences(before: SeenElement, after: SeenElement): Difference[] {
  if (before.shown !== after.shown) {
    const change = after.shown ? 'shown' : 'hidden';
    return [{ change, before: visibility(before), after: visibility(after) }];
  }
  if (!after.shown) return [];
  return (['position', 'direction', 'columns', 'ground'] as const)
    .filter((change) => before[change] !== after[change])
    .map((change) => ({
      change,
      before: String(before[change]),
      after: String(after[change]),
    }));
}

/**
 * Each element at both widths, by its mark. One the page drew anew is held to one that is gone, of its
 * kind and text; one with no other side is hidden there.
 */
function pairs(before: SeenElement[], after: SeenElement[]): [SeenElement, SeenElement][] {
  const gone = new Map(before.map((one) => [one.id, one]));
  const found = new Map<SeenElement, SeenElement>();
  const take = (one: SeenElement, other: SeenElement | undefined): void => {
    if (other === undefined) return;
    found.set(one, other);
    gone.delete(other.id);
  };
  for (const one of after) take(one, gone.get(one.id));
  for (const one of after) {
    if (found.has(one)) continue;
    const alike = (other: SeenElement) => other.kind === one.kind && other.text === one.text;
    take(one, Array.from(gone.values()).find(alike));
  }
  const away = (one: SeenElement): SeenElement => ({ ...one, shown: false });
  return [
    ...after.map((one): [SeenElement, SeenElement] => [found.get(one) ?? away(one), one]),
    ...Array.from(gone.values(), (one): [SeenElement, SeenElement] => [one, away(one)]),
  ];
}

/** What differs between two reads: how many elements, and the changes of the largest ones. */
export function layoutChanges(
  before: SeenElement[],
  after: SeenElement[],
): { elements: number; changes: LayoutChange[] } {
  const changed = pairs(before, after)
    .map(([was, is]) => ({ was, is, found: differences(was, is) }))
    .filter(({ found }) => found.length > 0)
    .sort((a, b) => Math.max(b.was.area, b.is.area) - Math.max(a.was.area, a.is.area));
  const changes = changed.flatMap(({ was, is, found }) =>
    found.map((difference) => ({
      ...difference,
      kind: is.kind,
      text: { pageText: is.text },
      type: { before: was.type, after: is.type },
    })),
  );
  return { elements: changed.length, changes: changes.slice(0, CHANGES_MAX) };
}
