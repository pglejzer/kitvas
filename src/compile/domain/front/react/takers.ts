// The components a render function's value goes to: each that requires a prop of the value's type.

import type { DescribedComponent } from '../../described.ts';
import type { ExportFacts, PropFacts } from '../../type-facts.ts';
import { headOf } from './example.ts';

/** A component, the prop it takes the value by, its other required attributes, and the names all of it imports. */
export type Taker = { name: string; prop: string; attrs: string; imports: string[] };

/**
 * By the `named` key of a type, the components that require a prop of it, in kit order. Not
 * covered: a component that requires `children` too.
 */
export function takersOf(
  components: DescribedComponent[],
  propsOf: Map<string, PropFacts[]>,
  makersOf: Map<string, ExportFacts[]>,
): Map<string, Taker[]> {
  const takers = new Map<string, Taker[]>();
  for (const { name } of components) {
    const required = (propsOf.get(name) ?? []).filter((prop) => !prop.optional);
    if (required.some((prop) => prop.name === 'children')) continue;
    for (const prop of required) {
      const { named } = prop.type;
      if (named === '') continue;
      const others = required.filter((other) => other !== prop);
      const head = headOf(name, others, makersOf.get(name) ?? [], new Map(), false);
      if (head === null) continue;
      const taker = {
        name,
        prop: prop.name,
        attrs: head.text.slice(name.length),
        imports: [name, ...head.imports],
      };
      takers.set(named, [...(takers.get(named) ?? []), taker]);
    }
  }
  return takers;
}
