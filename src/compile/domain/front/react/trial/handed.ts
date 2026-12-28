// A part that takes a value only its holder hands on (`DescribedComponent.handed`), in that holder's
// function: what stands between the two stands inside the function too, as the value lives there.

import type { DescribedComponent } from '../../../described.ts';
import { htmlChain, withLevels, wrappedIn, wrappersOf } from './chains.ts';
import { nameChain } from './family.ts';
import type { Round, Variant } from './trial.ts';

/**
 * `c` right in its holder's function, then with the levels between a holder that is a table part and
 * its element, then with the whole HTML chain its element needs. The holder stands in the chain it
 * drew in, else in its name chain. Not covered: an element that takes no text, and a wrapper between
 * the two that takes such a value itself.
 */
export function handedForms(
  { kit, names, of, chosen, tags, inner }: Round,
  { name, handed }: DescribedComponent,
): Variant[] {
  if (handed === undefined) return [];
  const { holder, part } = handed;
  const tag = tags.get(name);
  const around = chosen.get(holder.name)?.chain ?? nameChain(holder.name, names);
  const own = [...wrappersOf(of(around)), holder];
  const others = kit.filter((one) => one.name !== holder.name);
  const levels = htmlChain(name, tag ?? '', others, tags, inner, true) ?? [];
  return [own, withLevels(own, name, tag, kit, tags), [...own, ...levels]].map((wrappers) =>
    wrappedIn(wrappers, part),
  );
}
