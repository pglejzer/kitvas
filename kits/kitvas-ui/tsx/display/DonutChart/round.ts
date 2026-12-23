// The pure part of the donut chart: which parts it draws, their colours and where each arc lies.

export type DonutPart = { id: string; label: string; value: number };

/** A donut has at most this many parts; the fifth and every colour after the fourth is the quiet one. */
export const MOST_PARTS = 5;

const TONES = ['swatch-teal', 'swatch-copper', 'swatch-rose', 'swatch-coral'];

/** The colour token of the part at a place: four data colours in a fixed order, then the quiet one. */
export const toneAt = (index: number): string => TONES[index] ?? 'ink-mid';

/** The parts, the largest first; more than five become the largest four and one part for the rest. */
export function groupParts(data: DonutPart[], otherLabel: string): DonutPart[] {
  const sorted = [...data].sort((a, b) => b.value - a.value);
  if (sorted.length <= MOST_PARTS) return sorted;
  const rest = sorted.slice(MOST_PARTS - 1);
  const value = rest.reduce((sum, part) => sum + part.value, 0);
  return [...sorted.slice(0, MOST_PARTS - 1), { id: 'other', label: otherLabel, value }];
}

/**
 * The arcs of a ring of a given circumference, clockwise from the top, as the dash and the offset of
 * a stroke. Each arc gives up `gap` of its length, half at either end, so parts are split by the
 * ground; a ring of one part has no gap.
 */
export function arcs(
  values: number[],
  circumference: number,
  gap: number,
): { dash: number; offset: number }[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  const live = values.filter((value) => value > 0).length;
  const cut = live > 1 ? gap : 0;
  let start = 0;
  return values.map((value) => {
    const share = total > 0 ? value / total : 0;
    const arc = {
      dash: value > 0 ? Math.max(0, share * circumference - cut) : 0,
      offset: -(start * circumference + cut / 2),
    };
    start += share;
    return arc;
  });
}
