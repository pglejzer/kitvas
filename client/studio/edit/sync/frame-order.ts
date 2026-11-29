// Which card takes a build first (the live loop, `live-frame.ts`): the card the person works in,
// then the cards on screen, the biggest part showing first, then the ones off screen. Each takes
// the build on the same thread, so the one looked at must not wait behind the ones that are not.

export type Placed = {
  /** The card of the selection or the last edit. */
  selected: boolean;
  /** The part of the card showing on the canvas, in pixels squared; 0 when off screen. */
  area: number;
};

/** The selection's card and every card on screen take a build at once; the rest wait their turn. */
export const takesNow = (item: Placed): boolean => item.selected || item.area > 0;

/** `items` in the order they take a build: the selection's card, the visible by area, the rest. */
export function frameOrder<T extends Placed>(items: readonly T[]): T[] {
  const rank = (item: Placed): number => (item.selected ? 0 : item.area > 0 ? 1 : 2);
  return [...items].sort((a, b) => rank(a) - rank(b) || b.area - a.area);
}
