// A component read from the types of a package or a folder, as kit.json holds it.

import type { DescribedComponent } from '../../../compile/index.ts';
import { isRecord } from '../../../shared/index.ts';
import { categoryOf } from '../compiled-entry.ts';
import type { KitComponent } from '../contract.ts';

/** The entry kit.json held: a component that was valid when kitvas wrote it, or nothing. */
const heldOf = (before: unknown): Partial<KitComponent> =>
  isRecord(before) ? (before as Partial<KitComponent>) : {};

/** The props the held entry has at the places `one.open` names. */
const propsAtOpen = (one: DescribedComponent, held: Partial<KitComponent>) =>
  (held.props ?? []).filter((p) => one.open.includes(`props.${p.name}`));

/**
 * The open places of `one` that the entry kit.json held fills: a description or a prop that
 * differs from the compile's own, and a category that is not `display`, which the trial or a person
 * wrote there (`display` cannot be told from nothing).
 */
export function filledPlaces(one: DescribedComponent, before: unknown): string[] {
  const held = heldOf(before);
  return [
    ...(one.open.includes('category') && held.category !== undefined && held.category !== 'display'
      ? ['category']
      : []),
    ...(one.open.includes('description') &&
    held.description !== undefined &&
    held.description !== one.description
      ? ['description']
      : []),
    ...propsAtOpen(one, held)
      .filter((p) => !one.props.some((own) => JSON.stringify(own) === JSON.stringify(p)))
      .map((p) => `props.${p.name}`),
  ];
}

/**
 * An entry of kit.json from the description. `before` is the entry kit.json held: its `a11y` is
 * kept, and so is what it holds at each place `one.open` names.
 */
export function describedEntry(one: DescribedComponent, before?: unknown): KitComponent {
  const held = heldOf(before);
  const written = propsAtOpen(one, held);
  return {
    name: one.name,
    category: (one.open.includes('category') && held.category) || categoryOf(one),
    description: (one.open.includes('description') && held.description) || one.description,
    import: one.import,
    parts: one.parts,
    ...(one.polymorphic === undefined ? {} : { polymorphic: one.polymorphic }),
    styling: one.styling,
    props: [
      ...one.props.map((p) => written.find((w) => w.name === p.name) ?? p),
      ...written.filter((w) => !one.props.some((p) => p.name === w.name)),
    ],
    state: one.pairs,
    examples: one.example === null ? [] : [one.example],
    a11y: held.a11y ?? [],
    deprecated: one.deprecated,
  };
}
