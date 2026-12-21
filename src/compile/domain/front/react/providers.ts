// The providers a catalog may wrap the page in: components React's naming marks as a context's
// giver (`<X>Provider`), then any other component that takes a node as `children`, each required
// prop filled from the types alone.

import type { DescribedProvider } from '../../described.ts';
import type { ExportFacts, PropFacts } from '../../type-facts.ts';
import { type Entry, isHook, lastProps } from './component.ts';
import { enumValue } from './example.ts';
import { describeProp } from './props.ts';
import { nameParent } from './trial/family.ts';
import { inWords } from './words.ts';

export const PROVIDER_NAME = /Provider$/;

/** The first value of the entry's module declared with the prop's own type. */
const heldBy = (entry: Entry, exports: ExportFacts[], prop: PropFacts): string | undefined =>
  prop.type.named === ''
    ? undefined
    : exports.find(
        (e) => e.module === entry.facts.module && e.valueType === prop.type.named && !isHook(e),
      )?.name;

/**
 * The providers of one entry: none when a required prop other than `children` has no value; else
 * the bare one, then, for an optional prop with `fits` (the values of its module the reader found
 * assignable, its own type's among them), one candidate for each fit; an optional prop with no fits
 * that a value of its own type fills is bound in the one bound candidate and in every fitted one.
 */
function candidates(entry: Entry, exports: ExportFacts[]): DescribedProvider[] {
  const props: DescribedProvider['props'] = {};
  const bindings: DescribedProvider['bindings'] = {};
  const bound: DescribedProvider['bindings'] = {};
  const fitted: { prop: string; names: string[] }[] = [];
  const from = entry.import.from;
  for (const prop of lastProps(entry.facts)) {
    if (prop.name === 'children') continue;
    const held = heldBy(entry, exports, prop);
    if (prop.optional) {
      if (prop.fits !== undefined) fitted.push({ prop: prop.name, names: prop.fits });
      else if (held !== undefined) bound[prop.name] = { from, name: held };
      continue;
    }
    const described = describeProp(prop);
    const value =
      described.type === 'enum'
        ? enumValue(described)
        : described.type === 'string'
          ? inWords(prop.name)
          : undefined;
    if (value !== undefined) {
      props[prop.name] = value;
    } else if (held === undefined) {
      return [];
    } else {
      bindings[prop.name] = { from, name: held };
    }
  }
  const bare = { import: { from, name: entry.import.name }, props, bindings };
  const held = { ...bindings, ...bound };
  if (fitted.length === 0)
    return Object.keys(bound).length > 0 ? [bare, { ...bare, bindings: held }] : [bare];
  return [
    bare,
    ...fitted.flatMap(({ prop, names }) =>
      names.map((name) => ({ ...bare, bindings: { ...held, [prop]: { from, name } } })),
    ),
  ];
}

/**
 * Provider candidates; `entries` hold no context, `exports` are the read's. A static member is
 * none: a page's provider is imported by its own name. The ones named `<X>Provider` come first, in
 * kit order, then the other components whose `children` take a node, but never the root of a
 * compound (a `<P>Root` with a name parent or name children) nor the `P` beside it: the parts of
 * that family hold its context in their own chain.
 */
export function providerCandidates(entries: Entry[], exports: ExportFacts[]): DescribedProvider[] {
  const whole = entries.filter((entry) => entry.import.member === undefined);
  const names = whole.map((entry) => entry.name);
  const compound = new Set(
    names
      .filter(
        (name) =>
          name.endsWith('Root') &&
          (nameParent(name, names) !== undefined ||
            names.some((other) => nameParent(other, names) === name)),
      )
      .flatMap((root) => [root, root.slice(0, -'Root'.length)]),
  );
  const named = whole.filter((entry) => PROVIDER_NAME.test(entry.name));
  const nesting = whole.filter(
    (entry) =>
      !PROVIDER_NAME.test(entry.name) &&
      !compound.has(entry.name) &&
      lastProps(entry.facts).some((prop) => prop.name === 'children' && prop.type.node),
  );
  return [...named, ...nesting].flatMap((entry) => candidates(entry, exports));
}
