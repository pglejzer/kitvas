// A component as a wrapper once one of its variants was chosen: it opens as that variant does.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inChain } from './chains.ts';
import type { Holder } from './trial.ts';
import { pushed, withFlags, withOwnFlags } from './variants.ts';

/** Stands for what a holder holds while its code is cut around it. */
const HELD = '{held}';

/**
 * `c` with the opening its chosen `example` has: with an item pushed, the rest of that code its
 * closing; by its `full`; or with its flags on. One kept in another form opens as it is described.
 */
export function asChosen(c: DescribedComponent, example: DescribedExample | undefined): Holder {
  const { alone, full } = c;
  if (alone === null || c.opening === null || example === undefined) return c;
  const kept = (one: DescribedExample): boolean => example.code.includes(one.code);
  const push = c.pushes?.find((one) => kept(pushed(c, alone.code, one)));
  if (push !== undefined) {
    const around = inChain([c], { ...alone, code: HELD });
    const { code, imports } = pushed(c, around.code, push);
    const at = code.indexOf(HELD);
    return {
      ...c,
      alone: { ...alone, imports },
      opening: code.slice(0, at),
      closing: code.slice(at + HELD.length),
    };
  }
  if (full !== null && kept(full)) {
    return { ...c, alone: { ...alone, imports: full.imports }, opening: c.fullOpening };
  }
  return kept(withFlags(c, alone)) ? withOwnFlags(c) : c;
}
