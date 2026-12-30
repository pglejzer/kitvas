// `kitvas rework propose`: the protected list kitvas proposes from the original's inventory (spec
// 5.3). Pure: the person confirms or edits it through the skill, which writes `protected.json`.

import { VIEWPORTS } from '../domain/page/page.ts';
import type { Inventory, ProtectedItem } from '../domain/rework/before.ts';
import { type InventoryItem, normalise, priceValue } from '../domain/rework/inventory.ts';

const [, LAPTOP] = VIEWPORTS;
const WIDTHS = VIEWPORTS.map((viewport) => viewport.width);

/** Kind and text as a person reads them; a price by its value, so `$1,299.00` and `$1299` are one. */
function sameKey(item: InventoryItem): string {
  const value = item.kind === 'price' ? priceValue(item.text) : null;
  return `${item.kind}:${value === null ? normalise(item.text) : String(value)}`;
}

/** Items with text, without repeats across widths, in inventory order. */
function distinct(items: readonly InventoryItem[]): InventoryItem[] {
  const seen = new Set<string>();
  const kept: InventoryItem[] = [];
  for (const item of items) {
    if (item.text.trim() === '') continue;
    const key = sameKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(item);
  }
  return kept;
}

/**
 * The links of the header, per width: the links before the first h1 of that width, else before its
 * first heading. A width without a heading gives none, because its footer links would count too.
 */
function headerLinks(items: readonly InventoryItem[]): InventoryItem[] {
  const widths = [...new Set(items.map((item) => item.width))];
  return widths.flatMap((width) => {
    const here = items.filter((item) => item.width === width);
    const h1 = here.findIndex((item) => item.kind === 'heading' && item.level === 1);
    const cut = h1 !== -1 ? h1 : here.findIndex((item) => item.kind === 'heading');
    return cut === -1 ? [] : here.slice(0, cut).filter((item) => item.kind === 'link');
  });
}

/**
 * The main action: the first control with a fill of its own and words (a button or a link), at the
 * laptop width, else at any width; else the first action with text, at the laptop width, else at all.
 */
function mainAction(items: readonly InventoryItem[]): InventoryItem | undefined {
  const withText = items.filter(
    (item) => (item.kind === 'action' || item.kind === 'link') && item.text.trim() !== '',
  );
  const filled = withText.filter((item) => item.filled === true);
  const actions = withText.filter((item) => item.kind === 'action');
  const atLaptop = (list: InventoryItem[]) => list.find((item) => item.width === LAPTOP.width);
  return atLaptop(filled) ?? filled[0] ?? atLaptop(actions) ?? actions[0];
}

/** An item the check finds at some of the widths is asked for there only; a link is asked for at every width. */
function protectedItem(id: string, item: InventoryItem): ProtectedItem {
  const base = { id, kind: item.kind, find: item.text.trim() };
  const { held } = item;
  // A phone hides the header's links in a closed menu and the capture clicks nothing on a live page,
  // so it cannot tell where a link is; the check of a version does open menus.
  if (item.kind === 'link' || held === undefined || held.length === 0) return base;
  return held.length < WIDTHS.length ? { ...base, widths: [...held].sort((a, b) => a - b) } : base;
}

/** An item the check can never find on the original, whatever a version does, has no place on the list. */
const found = (item: InventoryItem): boolean => item.held === undefined || item.held.length > 0;

type Candidate = { item: ProtectedItem; found: boolean };

const candidate = (id: string, item: InventoryItem): Candidate => ({
  item: protectedItem(id, item),
  found: found(item),
});

const numbered = (prefix: string, items: InventoryItem[]): Candidate[] =>
  items.map((item, index) => candidate(`${prefix}-${index + 1}`, item));

/** A control that does something where it stands: a button, or a link with no address of its own. */
const actsHere = ({ kind, href = '' }: InventoryItem): boolean =>
  kind === 'action' || (kind === 'link' && /^(#?$|javascript:)/i.test(href.trim()));

/**
 * The proposal: the brand mark (`brand`), the main action (`cta`), every price (`price-1`, …),
 * every field (`field-1`, …) and the header's links (`nav-1`, …), without the one that is the main
 * action. Repeats across the widths are dropped by kind and normalised text. `unfound` holds the
 * items the check finds at no width of the original itself, `acts` the names of the controls that
 * do something on the page, which the capture did not press (ADR 0036).
 */
export function proposeProtected(inventory: Inventory): {
  items: ProtectedItem[];
  unfound: ProtectedItem[];
  acts: string[];
} {
  const { items } = inventory;
  const all: Candidate[] = [];
  const [brand] = distinct(items.filter((item) => item.kind === 'brand'));
  if (brand) all.push(candidate('brand', brand));
  const action = mainAction(items);
  if (action) all.push(candidate('cta', action));
  all.push(...numbered('price', distinct(items.filter((item) => item.kind === 'price'))));
  all.push(...numbered('field', distinct(items.filter((item) => item.kind === 'field'))));
  const nav = distinct(headerLinks(items)).filter(
    (link) => action === undefined || sameKey(link) !== sameKey(action),
  );
  all.push(...numbered('nav', nav));
  return {
    items: all.filter((entry) => entry.found).map((entry) => entry.item),
    unfound: all.filter((entry) => !entry.found).map((entry) => entry.item),
    // One kind for all, so a button at one width and a `#` link at another are one name.
    acts: distinct(items.filter(actsHere).map((item) => ({ ...item, kind: 'action' }))).map(
      (item) => item.text.trim(),
    ),
  };
}
