// The components a page's console says are deprecated. Pure.

import type { DescribedComponent } from '../../../compile/index.ts';

/** A dotted name as a line of text writes it, whatever quotes or marks stand around it. */
const NAME = /[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/g;

/**
 * The names of the components a notice deprecates: a notice names what it deprecates before its
 * first "is deprecated" or "is legacy" (what stands after it is the replacement), so a line whose
 * subject holds the component's import path (`name`, or `name.member`) as a whole name and none of
 * its props is about the component; one that names a prop is about that prop.
 */
export function deprecatedBy(components: DescribedComponent[], lines: string[]): Set<string> {
  const marked = new Set<string>();
  for (const line of lines) {
    const subject = (line.split(/\bis (?:deprecated|legacy)\b/i)[0] ?? '').match(NAME) ?? [];
    // A name that another one of the subject starts with, after a dot, is that one's owner.
    const names = new Set(subject.filter((one) => !subject.some((to) => to.startsWith(`${one}.`))));
    for (const { name, import: from, props } of components) {
      const path = from.member === undefined ? from.name : `${from.name}.${from.member}`;
      if (names.has(path) && !props.some((prop) => names.has(prop.name))) marked.add(name);
    }
  }
  return marked;
}
