// The wrappers of a trial's variants, and the ones HTML's table model asks for: which component
// (or bare element) stands at each level around an element of a tag.

import type { DescribedComponent } from '../../described.ts';
import { PARENT_TAGS } from './html-content.ts';

/** One level around an example: a component's opening and its imports, or a bare element (its tag as the name, no imports). */
export type Wrapper = { name: string; opening: string; imports: string[] };

/** The wrappers of a chain that hold an element, with the imports their opening needs (`alone`'s): one whose opening is null is left out. */
export const wrappersOf = (chain: DescribedComponent[]): Wrapper[] =>
  chain.flatMap((c) =>
    c.opening === null || c.alone === null
      ? []
      : [{ name: c.name, opening: c.opening, imports: c.alone.imports }],
  );

/** The level a table model asks for that no component draws: the element itself. */
const bareLevel = (tag: string): Wrapper => ({ name: tag, opening: `<${tag}>`, imports: [] });

const commonPrefix = (a: string, b: string): number => {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n;
};

/** Of `candidates`, the longest common prefix with `name`, then the shortest name, then kit order. */
function closest(name: string, candidates: DescribedComponent[]): DescribedComponent | undefined {
  let best: DescribedComponent | undefined;
  for (const w of candidates) {
    const better =
      best === undefined ||
      commonPrefix(w.name, name) > commonPrefix(best.name, name) ||
      (commonPrefix(w.name, name) === commonPrefix(best.name, name) &&
        w.name.length < best.name.length);
    if (better) best = w;
  }
  return best;
}

/**
 * The wrappers an element of `tag` needs to stand in, outermost first, each picked by `closest`:
 * a component whose tag is the needed one, with the wrappers that tag needs in turn; else one whose
 * element holds an element of that tag (`inner`), which stands for what holds it too. With `bare`
 * a level no component draws is the bare element of the first tag it may stand in, with what that
 * needs in turn; without it, undefined when a needed tag has no component.
 */
export function htmlChain(
  name: string,
  tag: string,
  components: DescribedComponent[],
  tags: Map<string, string>,
  inner: Map<string, string[]>,
  bare: boolean,
): Wrapper[] | undefined {
  const parents = PARENT_TAGS[tag];
  if (parents === undefined) return [];
  for (const parentTag of parents) {
    const own = closest(
      name,
      components.filter((w) => tags.get(w.name) === parentTag),
    );
    const outer =
      own === undefined ? undefined : htmlChain(name, parentTag, components, tags, inner, bare);
    if (own !== undefined && outer !== undefined) return [...outer, ...wrappersOf([own])];
    const holds = components.filter((w) => inner.get(w.name)?.includes(parentTag) === true);
    const holder = closest(name, holds);
    if (holder !== undefined) return wrappersOf([holder]);
  }
  if (!bare) return undefined;
  return parents
    .slice(0, 1)
    .flatMap((first) => [
      ...(htmlChain(name, first, components, tags, inner, bare) ?? []),
      bareLevel(first),
    ]);
}

/**
 * The wrappers HTML's table model puts between an element of `holderTag` and one of `tag`,
 * outermost first, each picked by `closest` (a component of the level's tag, else the bare
 * element): [] when it stands right in it, undefined when no chain of levels leads there.
 */
export function between(
  name: string,
  tag: string,
  holderTag: string,
  components: DescribedComponent[],
  tags: Map<string, string>,
): Wrapper[] | undefined {
  const parents = PARENT_TAGS[tag] ?? [];
  for (const parentTag of parents) {
    if (parentTag === holderTag) return [];
    const own = closest(
      name,
      components.filter((w) => tags.get(w.name) === parentTag),
    );
    const outer =
      own === undefined ? undefined : between(name, parentTag, holderTag, components, tags);
    if (own !== undefined && outer !== undefined) return [...outer, ...wrappersOf([own])];
  }
  for (const parentTag of parents) {
    const outer = between(name, parentTag, holderTag, components, tags);
    if (outer !== undefined) return [...outer, bareLevel(parentTag)];
  }
  return undefined;
}
