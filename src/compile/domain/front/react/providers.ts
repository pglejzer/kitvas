// The providers a catalog may wrap the page in: components React's naming marks as a context's
// giver (`<X>Provider`), each required prop filled from the types alone.

import type { DescribedProvider } from '../../described.ts';
import type { ExportFacts } from '../../type-facts.ts';
import { type Entry, isHook, lastProps } from './component.ts';
import { enumValue } from './example.ts';
import { describeProp } from './props.ts';
import { inWords } from './words.ts';

const PROVIDER_NAME = /Provider$/;

/** The provider of one entry, or undefined when a required prop other than `children` has no value. */
function candidate(entry: Entry, exports: ExportFacts[]): DescribedProvider | undefined {
  const props: DescribedProvider['props'] = {};
  const bindings: DescribedProvider['bindings'] = {};
  for (const prop of lastProps(entry.facts)) {
    if (prop.name === 'children' || prop.optional) continue;
    const described = describeProp(prop);
    const value =
      described.type === 'enum'
        ? enumValue(described)
        : described.type === 'string'
          ? inWords(prop.name)
          : undefined;
    if (value !== undefined) {
      props[prop.name] = value;
      continue;
    }
    // A value of the package declared with the prop's own type: the first of its module.
    const held =
      prop.type.named === ''
        ? undefined
        : exports.find(
            (e) => e.module === entry.facts.module && e.valueType === prop.type.named && !isHook(e),
          );
    if (held === undefined) return undefined;
    bindings[prop.name] = { from: entry.import.from, name: held.name };
  }
  return { import: { from: entry.import.from, name: entry.import.name }, props, bindings };
}

/**
 * Provider candidates in kit order; `entries` hold no context, `exports` are the read's. A static
 * member is none: a page's provider is imported by its own name.
 */
export function providerCandidates(entries: Entry[], exports: ExportFacts[]): DescribedProvider[] {
  return entries
    .filter((entry) => entry.import.member === undefined && PROVIDER_NAME.test(entry.name))
    .flatMap((entry) => candidate(entry, exports) ?? []);
}
