// What a page holds, as a list a person would recognise: headings, texts, links, actions, fields,
// images, prices and the brand mark. Read from a live page for `rework` (ADR 0045) and compared
// with a version by the protected rule.

import { IMAGE_FILE, type Zod, z } from '../../../shared/index.ts';

export const INVENTORY_KINDS = [
  'heading',
  'text',
  'link',
  'action',
  'field',
  'image',
  'price',
  'brand',
] as const;

export const InventoryItemSchema = z.strictObject({
  kind: z.enum(INVENTORY_KINDS),
  /** The visible text, the accessible name of an action, a field's label, an image's alt. */
  text: z.string(),
  href: z.string().optional(),
  /** Heading level, 1 to 6. */
  level: z.number().int().min(1).max(6).optional(),
  /** The width it was seen at. */
  width: z.number().int(),
  /** A link or action with a fill of its own that draws words; absent when it has none. */
  filled: z.boolean().optional(),
  /** The widths at which the check finds this item on the original itself; only for a measured page. */
  held: z.array(z.number().int()).optional(),
  /** `measured` from a live page; `read` by the skill from an image. */
  read: z.enum(['measured', 'read']),
});

export type InventoryItem = Zod.infer<typeof InventoryItemSchema>;

const int = z.number().int();

/** A picture the original shows: one entry per address. */
export const PagePictureSchema = z.strictObject({
  /** The address as the page asks for it, absolute. */
  src: z.string(),
  /** Its own size in px; null for a background, whose own size the page does not tell. */
  natural: z.tuple([int, int]).nullable(),
  /** The size it is drawn at, at the widest width it was seen at. */
  drawn: z.tuple([int, int]),
  alt: z.string().optional(),
  /** The nearest heading or text of the block it stands in; '' when there is none. */
  near: z.string(),
  widths: z.array(int),
  /** Its file in the version's `src/img/`, once `rework images` saved it. */
  file: z.string().regex(IMAGE_FILE).optional(),
});

export type PagePicture = Zod.infer<typeof PagePictureSchema>;

/**
 * The pictures of the original seen at several widths, joined by address: one entry each, the
 * widths it was seen at, the drawn size of the widest one. Order of first sight.
 */
export function joinPictures(
  seen: readonly { width: number; pictures: PagePicture[] }[],
): PagePicture[] {
  const joined = new Map<string, PagePicture>();
  for (const { width, pictures } of seen) {
    for (const picture of pictures) {
      const known = joined.get(picture.src);
      if (known === undefined) {
        joined.set(picture.src, { ...picture, widths: [width] });
        continue;
      }
      if (width > Math.max(...known.widths)) known.drawn = picture.drawn;
      known.widths.push(width);
      known.natural ??= picture.natural;
    }
  }
  return [...joined.values()];
}

/**
 * Text as it is compared between a page and a version: case, spacing, quotes and dashes folded,
 * invisible format characters dropped.
 */
export function normalise(text: string): string {
  return (
    text
      .normalize('NFKC')
      // Invisible format characters (a word joiner, a soft hyphen) are never heard or read.
      .replace(/\p{Cf}/gu, '')
      .toLowerCase()
      .replace(/[‘’‚‛′]/g, "'")
      .replace(/[“”„‟″]/g, '"')
      .replace(/[‐-―−]/g, '-')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

/** Currency symbols as escapes, and the codes a price may carry. */
const CURRENCY_SYMBOLS = /[$€£¥₹₩₽]/g;
const CURRENCY_WORDS =
  /z\u0142|(?<![a-z])(?:usd|eur|gbp|pln|chf|czk|sek|nok|dkk|jpy|cad|aud|rub|uah|huf|ron|kr|zl)(?![a-z])/g;

/**
 * The number in a price text, or null when the text is no price: no digits, or letters other than
 * a currency code, or anything but digits and separators once the currency is taken away. The last
 * separator followed by exactly two digits is the decimal one; every other separator groups.
 */
export function priceValue(text: string): number | null {
  const rest = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(CURRENCY_SYMBOLS, ' ')
    .replace(CURRENCY_WORDS, ' ')
    .trim();
  if (!/^\d(?:[\d\s.,]*\d)?$/.test(rest)) return null;
  const at = Math.max(rest.lastIndexOf('.'), rest.lastIndexOf(','), rest.lastIndexOf(' '));
  const decimal = at >= 0 && /^\d{2}$/.test(rest.slice(at + 1)) && /^[.,]$/.test(rest.charAt(at));
  const whole = (decimal ? rest.slice(0, at) : rest).replace(/\D/g, '');
  const value = Number(decimal ? `${whole}.${rest.slice(at + 1)}` : whole);
  return Number.isFinite(value) ? value : null;
}
