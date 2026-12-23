// What a component holds: the elements the kit draws in the place of its empty ones, and React's key
// on it and on each element it holds.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inWords } from '../words.ts';
import { inChain, wrapped } from './chains.ts';
import { elementsOf, heldIn, tagOf } from './elements.ts';
import { replacing } from './holder.ts';
import type { Round, Tried, Variant } from './trial.ts';
import { withAttrs } from './variants.ts';

/** The empty element an example writes for a required child whose type names no component. */
const PLACE = '<span />';

/** `alone` of `c` holding `inner`, with `imports` added. */
const holdingOf = (
  c: DescribedComponent,
  alone: DescribedExample,
  inner: string,
  imports: string[],
): DescribedExample => ({
  ...alone,
  code: `${tagOf(c.name, alone.code)}${inner}</${c.name}>`,
  imports: [...new Set([...alone.imports, ...imports])],
});

/** The codes a chosen example may write the element of `m` in. */
const formsOf = (m: DescribedComponent): string[] =>
  [m.alone, m.bare].flatMap((form) => form?.code ?? []);

/**
 * `c`, whose `alone` holds empty elements for children, in the place where an item stands, in
 * whichever of its forms, holding that item: its first place is the item's opening with the name of
 * `c` in words (its `alone` when it has no opening), the others stay. An item is a part of its own family, then a component one of whose
 * forms a chosen example writes at least twice (a list). What holds the items may read them as data
 * and show their words itself, so such a variant must have React render something of `c`. Not
 * covered: a second child that must be of a given kind to draw, and a kit with no item.
 */
export function asItem(round: Round, c: DescribedComponent): Variant[] {
  const { kit, parents, chosen } = round;
  const { alone } = c;
  if (alone === null) return [];
  const children = heldIn(c.name, alone.code);
  if (!children.includes(PLACE)) return [];
  const parent = parents.get(c.name);
  const others = kit.filter((m) => m.name !== c.name && m.alone !== null);
  const sibling = (m: DescribedComponent): boolean =>
    parent !== undefined && parents.get(m.name) === parent;
  const listed = (m: DescribedComponent): boolean =>
    [...chosen.values()].some((t) =>
      formsOf(m).some((form) => t.example.code.split(form).length > 2),
    );
  const items = [...others.filter(sibling), ...others.filter((m) => !sibling(m) && listed(m))];
  return items.flatMap((m) => {
    const item = m.alone;
    if (item === null) return [];
    const { code } = m.opening === null ? item : inChain([m], { ...item, code: inWords(c.name) });
    const held = holdingOf(
      c,
      alone,
      children.replace(PLACE, () => code),
      item.imports,
    );
    return formsOf(m)
      .flatMap((form) => replacing(round, c, c.name, form, held))
      .map((v) => ({ ...v, renders: true as const }));
  });
}

/**
 * `c` with each empty element among its children replaced, one for each place, the last ones again
 * when there are fewer: by the chosen example of its name parent and of the first component that
 * draws a button, each alone and in the name chain, and, in each chain of `tried`, by what the
 * chosen example of each wrapper there holds. Words alone fill no place.
 */
export function filled(round: Round, c: DescribedComponent, tried: Tried[]): Variant[] {
  const { kit, of, parents, chosen, tags } = round;
  const { alone } = c;
  if (alone === null) return [];
  const children = heldIn(c.name, alone.code);
  if (!children.includes(PLACE)) return [];
  const holding = (elements: string[], imports: string[]): DescribedExample => {
    let place = 0;
    const inner = children.replaceAll(PLACE, () => elements[place++ % elements.length] ?? '');
    return holdingOf(c, alone, inner, imports);
  };
  const button = kit.find((m) => chosen.has(m.name) && tags.get(m.name) === 'button');
  const whole = [parents.get(c.name), button?.name].flatMap((name) => {
    const drew = chosen.get(name ?? '');
    if (drew === undefined) return [];
    const example = holding([drew.example.code], drew.example.imports);
    return [{ example, chain: [] }, wrapped(round.shapeOf(c).family, example)];
  });
  const inWrappers = tried.flatMap((t) =>
    t.chain.flatMap((name) => {
      const drew = chosen.get(name);
      const elements = drew === undefined ? [] : elementsOf(heldIn(name, drew.example.code));
      return drew === undefined || elements.length === 0
        ? []
        : [wrapped(of(t.chain), holding(elements, drew.example.imports))];
    }),
  );
  return [...whole, ...inWrappers];
}

/** `example` with React's key on `c`, its name in words, and on each element it holds, its place. */
export function keyed(c: DescribedComponent, example: DescribedExample): DescribedExample {
  const tag = tagOf(c.name, example.code);
  const children = heldIn(c.name, example.code);
  const inner = elementsOf(children).reduce(
    (code, element, i) =>
      code.replace(element, () => element.replace(/^<[\w.]+/, (start) => `${start} key="${i}"`)),
    children,
  );
  const code = example.code.replace(
    `${tag}${children}`,
    () => `${withAttrs(c.name, tag, ` key="${inWords(c.name)}"`)}${inner}`,
  );
  return { ...example, code };
}
