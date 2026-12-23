// A component whose required children are the elements of other components of the kit: its example
// holds those components' examples, where the type of `children` names the props they take.

import type { DescribedComponent, DescribedExample } from '../../described.ts';
import type { ExportFacts, PropFacts } from '../../type-facts.ts';
import { exampleOf } from './example.ts';
import type { Taker } from './takers.ts';

type Alone = DescribedExample | null;

/** Its required `children`, where they are no node and no string and name the elements they take. */
function itemSlot(props: PropFacts[]): PropFacts | undefined {
  const slot = props.find((prop) => prop.name === 'children' && !prop.optional);
  if (slot === undefined) return undefined;
  const { type } = slot;
  return !type.node && !type.kinds.includes('string') && type.elements.length > 0
    ? slot
    : undefined;
}

/**
 * The example of each component whose required children name the elements they take, with those
 * components' examples as its content: one of each family of a tuple, two of a list's. A family is
 * given to the exported component whose props type or a base of it has that family; of several, a
 * component that needs no element first, then the nearer props type, then kit order. Of several
 * alternatives, the one that needs the fewest elements of their own. A component already being
 * filled is not chosen again, which ends a cycle; where nothing fits, the example stays as it was.
 */
export function itemExamples(
  components: DescribedComponent[],
  propsOf: Map<string, PropFacts[]>,
  alones: Map<string, Alone>,
  familiesOf: Map<string, string[]>,
  makersOf: Map<string, ExportFacts[]>,
  takers: Map<string, Taker[]>,
): Map<string, DescribedExample> {
  const slotOf = (name: string): PropFacts | undefined => itemSlot(propsOf.get(name) ?? []);

  const best = (family: string, held: string[]): string | undefined =>
    components
      .filter((c) => !held.includes(c.name) && familiesOf.get(c.name)?.includes(family) === true)
      .map((c) => ({
        name: c.name,
        needs: slotOf(c.name) === undefined ? 0 : 1,
        near: familiesOf.get(c.name)?.indexOf(family) ?? 0,
      }))
      .sort((a, b) => a.needs - b.needs || a.near - b.near)[0]?.name;

  const fill = (name: string, held: string[]): Alone => {
    const own = alones.get(name) ?? null;
    const component = components.find((c) => c.name === name);
    const slot = slotOf(name);
    if (component === undefined || slot === undefined) return own;
    const inside = [...held, name];
    const chosen = slot.type.elements
      .map((alternative) => alternative.map((family) => best(family, inside)))
      .filter((names): names is string[] => names.every((one) => one !== undefined))
      .sort(
        (a, b) =>
          a.filter((one) => slotOf(one) !== undefined).length -
          b.filter((one) => slotOf(one) !== undefined).length,
      )[0];
    if (chosen === undefined) return own;
    const parts = chosen.flatMap((one) => fill(one, inside) ?? []);
    const props = propsOf.get(name) ?? [];
    return exampleOf(
      component,
      props,
      chosen.length === 1 && slot.type.kinds.includes('array') ? [...parts, ...parts] : parts,
      makersOf.get(name) ?? [],
      takers,
    );
  };

  const filled = new Map<string, DescribedExample>();
  for (const component of components) {
    if (slotOf(component.name) === undefined) continue;
    const example = fill(component.name, []);
    if (example !== null) filled.set(component.name, example);
  }
  return filled;
}
