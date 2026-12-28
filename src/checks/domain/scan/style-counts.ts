// The spacing, radii, shadows and sizes of type a page or a kit's drawn examples use, counted by
// value: what `kit scale` proposes tokens from, and what a rework's capture keeps of the original.

import { type Zod, z } from '../../../shared/index.ts';
import { counted } from './scan-facts.ts';

const LIMITS = { spacing: 16, radii: 8, shadows: 8, sizes: 12 } as const;

export const StyleCountsSchema = z.strictObject({
  spacing: counted(LIMITS.spacing),
  radii: counted(LIMITS.radii),
  shadows: counted(LIMITS.shadows),
  // A counts.json of a released version has none.
  sizes: counted(LIMITS.sizes).default([]),
});
export type StyleCounts = Zod.infer<typeof StyleCountsSchema>;

type Tally = StyleCounts['spacing'];

function sum(lists: readonly Tally[], max: number): Tally {
  const by = new Map<string, number>();
  for (const list of lists) {
    for (const { value, count } of list) by.set(value, (by.get(value) ?? 0) + count);
  }
  return Array.from(by, ([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || (a.value < b.value ? -1 : a.value > b.value ? 1 : 0))
    .slice(0, max);
}

/** The counts added by value, most used first, each list cut to the schema's size. */
export function sumCounts(all: readonly StyleCounts[]): StyleCounts {
  return {
    spacing: sum(
      all.map((one) => one.spacing),
      LIMITS.spacing,
    ),
    radii: sum(
      all.map((one) => one.radii),
      LIMITS.radii,
    ),
    shadows: sum(
      all.map((one) => one.shadows),
      LIMITS.shadows,
    ),
    sizes: sum(
      all.map((one) => one.sizes),
      LIMITS.sizes,
    ),
  };
}
