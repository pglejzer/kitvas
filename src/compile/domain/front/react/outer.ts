// A component the source passes on from another package (`ExportFacts.passes`) draws only inside
// something of that package. That package's types are read too, and its components that hold an
// element stand on the passed component as `outer`: the trial tries it inside each, and the kit
// offers as a helper the one a written example imports.

import type { Described, DescribedComponent } from '../../described.ts';
import type { ExportFacts, ReadTypes } from '../../type-facts.ts';
import { describeReact } from './describe.ts';

/** The packages the source passes a component on from, each once, in export order. */
export const passedPackages = (exports: ExportFacts[]): string[] => [
  ...new Set(exports.flatMap((facts) => facts.passes ?? [])),
];

/**
 * The components of `front`, each one the source passes on from a package with that package's
 * `outer` components: those of `reads` (package to what its main module exports) that are no static
 * member, have an opening and whose example imports nothing but themselves. A name the kit holds, as
 * a component or a helper, is left out, and so is a name an earlier package gave: the kit's entry
 * exports each helper under its own name.
 */
export function withOuter(
  front: Pick<Described, 'components' | 'helpers'>,
  exports: ExportFacts[],
  reads: Map<string, ReadTypes>,
): DescribedComponent[] {
  const taken = new Set([...front.components, ...front.helpers].map((one) => one.name));
  const outer = new Map<string, DescribedComponent[]>();
  for (const [name, read] of reads) {
    const { components } = describeReact(read, { type: 'npm', package: name, version: '' });
    const holders = components.filter(
      (c) =>
        c.import.member === undefined &&
        c.opening !== null &&
        c.alone?.imports.every((used) => used === c.name) === true &&
        !taken.has(c.name),
    );
    for (const holder of holders) taken.add(holder.name);
    outer.set(name, holders);
  }
  return front.components.map((c) => {
    // The first module of the request keeps a name.
    const from = exports.find((facts) => facts.name === c.name)?.passes;
    const holders = c.import.member === undefined ? outer.get(from ?? '') : undefined;
    return holders === undefined || holders.length === 0 ? c : { ...c, outer: holders };
  });
}

/** The helpers of the `outer` components that `imports` name, each once, in the order `components` hold them. */
export function outerHelpers(
  components: DescribedComponent[],
  imports: ReadonlySet<string>,
): Described['helpers'] {
  const named = new Map(
    components
      .flatMap((c) => c.outer ?? [])
      .filter((holder) => imports.has(holder.name))
      .map((holder) => [holder.name, holder]),
  );
  return [...named.values()].map(({ name, import: { from }, description }) => ({
    name,
    import: { from, name },
    kind: 'component',
    description,
  }));
}
