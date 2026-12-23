// Open siblings that stand in each other: which one holds which is found by drawing every order.

import type { DescribedComponent } from '../../../described.ts';
import { wrapped } from './chains.ts';
import type { Round, Variant } from './trial.ts';
import { opened } from './variants.ts';

/** More open siblings than this give too many orders. */
const MOST_SIBLINGS = 3;

/** The open siblings of `c` that hold an element: the same name parent, none chosen or in a chosen chain. */
function openSiblings(round: Round, c: DescribedComponent): DescribedComponent[] {
  const { kit, parents, chosen, inChains } = round;
  const parent = parents.get(c.name);
  if (parent === undefined) return [];
  return kit.filter(
    (s) =>
      s.name !== c.name &&
      s.opening !== null &&
      parents.get(s.name) === parent &&
      !chosen.has(s.name) &&
      !inChains.has(s.name),
  );
}

/** Whether `chain` holds an open sibling of `c` (never one of its name chain) where there are more of them than `MOST_SIBLINGS`: that one must draw by itself first. */
export function inOpenSibling(round: Round, c: DescribedComponent, chain: string[]): boolean {
  const siblings = openSiblings(round, c);
  return siblings.length > MOST_SIBLINGS && siblings.some((s) => chain.includes(s.name));
}

/** `c` inside each of the nests `pick` makes of its open siblings, in its name chain, opened. */
function nestedIn(
  round: Round,
  c: DescribedComponent,
  pick: (siblings: DescribedComponent[]) => DescribedComponent[][],
): Variant[] {
  const { held, family } = round.shapeOf(c);
  if (held === null) return [];
  return pick(openSiblings(round, c)).map((nest) => {
    const chain = [...family, ...nest];
    const variant = wrapped(chain, held);
    return { ...variant, example: opened([...chain, c], variant.example) };
  });
}

/**
 * An open component inside every ordered choice of one or two of its open siblings (the same name
 * parent), in its name chain, opened: React's nearest provider decides which order reads well. Not
 * covered: more siblings than `MOST_SIBLINGS` (`nestedAlone` gives each one alone), and a component
 * inside three of them.
 */
export const nested = (round: Round, c: DescribedComponent): Variant[] =>
  nestedIn(round, c, (siblings) =>
    siblings.length > MOST_SIBLINGS
      ? []
      : [
          ...siblings.map((s) => [s]),
          ...siblings.flatMap((a) => siblings.filter((b) => b !== a).map((b) => [a, b])),
        ],
  );

/** Each open sibling alone, where there are more of them than `MOST_SIBLINGS` (no pairs): a part that needs two of them is not covered. */
export const nestedAlone = (round: Round, c: DescribedComponent): Variant[] =>
  nestedIn(round, c, (siblings) =>
    siblings.length > MOST_SIBLINGS ? siblings.map((s) => [s]) : [],
  );
