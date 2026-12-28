// What a component's props and events take, as the package declares it: the kit's entry says it to
// the person who writes a use. No copy, example or original reads it.

import type { DescribedProp } from './described.ts';

export type Taken = Pick<DescribedProp, 'type' | 'values' | 'open' | 'description' | 'takes'>;

export type IrTakes = {
  /** By a prop's `name`; none for a prop whose type is not declared, or says no more than its kind. */
  props: Record<string, Taken>;
  /** The function each event takes, by its `name`. */
  events: Record<string, string>;
};
