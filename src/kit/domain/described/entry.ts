// A component read from the types of a package or a folder, as kit.json holds it.

import type { DescribedComponent } from '../../../compile/index.ts';
import { categoryOf } from '../compiled-entry.ts';
import type { KitComponent } from '../contract.ts';

export function describedEntry(one: DescribedComponent): KitComponent {
  return {
    name: one.name,
    category: categoryOf(one),
    description: one.description,
    import: one.import,
    parts: one.parts,
    ...(one.polymorphic === undefined ? {} : { polymorphic: one.polymorphic }),
    styling: one.styling,
    props: one.props,
    state: one.pairs,
    examples: one.example === null ? [] : [one.example],
    a11y: [],
    deprecated: one.deprecated,
  };
}
