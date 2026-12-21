// The other values of the enums a variant writes, or that its error asks for.

import type { DescribedComponent } from '../../../described.ts';
import { tagOf } from './elements.ts';
import type { Round, Tried, Variant } from './trial.ts';
import { withValue } from './variants.ts';

/**
 * Each of `tried` once with each other value of each required enum of `c` and of its wrappers, and with
 * each value of an optional one that its first error names as a word. A value of two words, and two
 * enums that must change together, are not covered.
 */
export function enumValues(round: Round, c: DescribedComponent, tried: Tried[]): Variant[] {
  return tried.flatMap(({ example, chain, drawing }) => {
    const words = (drawing.errors[0] ?? '').split(/[^\w-]+/);
    return [...round.of(chain), c].flatMap((m) =>
      m.props.flatMap((p) =>
        (p.values ?? [])
          .filter((value) => p.required === true || words.includes(value))
          .filter((value) => !tagOf(m.name, example.code).includes(` ${p.name}="${value}"`))
          .map((value) => withValue(m, example.code, p.name, value))
          .map((code) => ({ example: { ...example, code }, chain })),
      ),
    );
  });
}
