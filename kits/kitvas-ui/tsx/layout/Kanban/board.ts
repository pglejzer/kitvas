/** What the moves need of an item. */
export type Placed = { id: string; column: string };

/** Where an item lands: before another item of the column, or at its end. */
export type Spot = { column: string; before: string | null };

/** The items with one moved to a column, before another item or at the column's end. */
export function moveItem<Item extends Placed>(
  items: Item[],
  id: string,
  column: string,
  before: string | null,
): Item[] {
  const item = items.find((one) => one.id === id);
  if (!item) return items;
  const rest = items.filter((one) => one.id !== id);
  const at = rest.findIndex((one) => one.id === before);
  return rest.toSpliced(at < 0 ? rest.length : at, 0, { ...item, column });
}

export const sameSpot = (one: Spot, other: Spot): boolean =>
  one.column === other.column && one.before === other.before;

/** Where an item stands now. */
export function spotOf(items: Placed[], item: Placed): Spot {
  const own = items.filter((one) => one.column === item.column);
  const next = own[own.findIndex((one) => one.id === item.id) + 1];
  return { column: item.column, before: next?.id ?? null };
}

/** The other items of a column, and the index among them where the item would land. */
function around(items: Placed[], id: string, spot: Spot): { others: Placed[]; at: number } {
  const others = items.filter((one) => one.column === spot.column && one.id !== id);
  const at = others.findIndex((one) => one.id === spot.before);
  return { others, at: at < 0 ? others.length : at };
}

/** The place an item would have in the column of a spot, from 1, and how many would be there. */
export function placeOf(items: Placed[], id: string, spot: Spot): { place: number; count: number } {
  const { others, at } = around(items, id, spot);
  return { place: at + 1, count: others.length + 1 };
}

/** The spot an arrow key moves an item to, the same one at an end; `undefined` for another key. */
export function spotByKey(
  items: Placed[],
  columns: string[],
  id: string,
  spot: Spot,
  key: string,
): Spot | undefined {
  const { others, at } = around(items, id, spot);
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const next = Math.max(0, at + (key === 'ArrowUp' ? -1 : 1));
    return { column: spot.column, before: others[next]?.id ?? null };
  }
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return undefined;
  const column = columns[columns.indexOf(spot.column) + (key === 'ArrowLeft' ? -1 : 1)];
  if (column === undefined) return spot;
  const there = items.filter((one) => one.column === column && one.id !== id);
  return { column, before: there[at]?.id ?? null };
}

export type ColumnBox = {
  id: string;
  left: number;
  right: number;
  /** The cards but the one that moves, from the top, by the height of their middles. */
  cards: { id: string; middle: number }[];
};

/** The spot under the pointer, in the nearest column when it is beside them all. */
export function spotAt(columns: ColumnBox[], x: number, y: number): Spot | undefined {
  const away = (column: ColumnBox) => Math.max(column.left - x, 0, x - column.right);
  const [column] = columns.toSorted((one, other) => away(one) - away(other));
  if (!column) return undefined;
  return { column: column.id, before: column.cards.find((card) => card.middle > y)?.id ?? null };
}

const EDGE = 48;
const PULL = 12;

/** How far a box scrolls in one frame (px) while something is dragged at `at` near its ends. */
export function edgePull(at: number, start: number, end: number): number {
  const past = Math.min(0, at - (start + EDGE)) + Math.max(0, at - (end - EDGE));
  return Math.round(Math.max(-1, Math.min(1, past / EDGE)) * PULL);
}
