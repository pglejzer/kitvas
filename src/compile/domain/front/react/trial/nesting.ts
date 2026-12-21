// Open siblings that stand in each other: which one holds which is found by drawing every order.

import type { DescribedComponent } from '../../../described.ts';
import { wrapped } from './chains.ts';
import type { Round, Variant } from './trial.ts';
import { opened } from './variants.ts';

/** More open siblings than this give too many orders. */
const MOST_SIBLINGS = 3;

/**
 * An open component inside every ordered choice of one or two of its open siblings (the same name
 * parent), in its name chain, opened: React's nearest provider decides which order reads well. Not
 * covered: more siblings than `MOST_SIBLINGS`, and a component inside three of them.
 */
export function nested(round: Round, c: DescribedComponent): Variant[] {
  const { kit, parents, chosen, inChains } = round;
  const { held, family } = round.shapeOf(c);
  const parent = parents.get(c.name);
  if (held === null || parent === undefined) return [];
  const siblings = kit.filter(
    (s) =>
      s.name !== c.name &&
      s.opening !== null &&
      parents.get(s.name) === parent &&
      !chosen.has(s.name) &&
      !inChains.has(s.name),
  );
  if (siblings.length > MOST_SIBLINGS) return [];
  const pairs = siblings.flatMap((a) => siblings.filter((b) => b !== a).map((b) => [a, b]));
  return [...siblings.map((s) => [s]), ...pairs].map((nest) => {
    const chain = [...family, ...nest];
    const variant = wrapped(chain, held);
    return { ...variant, example: opened([...chain, c], variant.example) };
  });
}
