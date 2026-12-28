// The example of a part that requires a value no example can write (an instance of a class the package
// keeps to itself): inside the component of its family that hands such a value to a render function,
// as a person writes it: `<Month>{({ day }) => <MonthCell day={day}>Month cell</MonthCell>}</Month>`.

import type { DescribedComponent } from '../../described.ts';
import type { ExportFacts, PropFacts } from '../../type-facts.ts';
import type { Entry } from './component.ts';
import { exampleOf, headOf } from './example.ts';
import { familyOf } from './trial/family.ts';
import { withAttrs } from './trial/variants.ts';
import type { Takers } from './values.ts';

type Handed = NonNullable<DescribedComponent['handed']>;

/**
 * By name, the `handed` of each component with a required prop that has no value: in the first
 * component of its family one of whose render functions is handed a value for every such prop. Of
 * several members that fit, the one named as the prop goes first. `described` stands in the order of
 * `entries`. Not covered: a value deeper in what the function is handed, and a holder that requires
 * such a value itself.
 */
export function handedExamples(
  entries: Entry[],
  described: DescribedComponent[],
  propsOf: Map<string, PropFacts[]>,
  makersOf: Map<string, ExportFacts[]>,
  takers: Takers,
): Map<string, Handed> {
  const names = described.map((c) => c.name);
  const byKey = new Map(entries.map((entry, index) => [entry.facts.key, described[index]]));
  const headWith = (name: string, props: PropFacts[]) =>
    headOf(name, props, makersOf.get(name) ?? [], takers, false);
  const exampleWith = (c: DescribedComponent, props: PropFacts[]) =>
    exampleOf(c, props, [], makersOf.get(c.name) ?? [], takers);

  /** `c` around what its render function `slot` returns, given `members`. */
  const holding = (
    c: DescribedComponent,
    slot: string,
    members: string[],
  ): Handed['holder'] | undefined => {
    const props = (propsOf.get(c.name) ?? []).filter((p) => p.name !== slot);
    const head = headWith(c.name, props);
    const example = exampleWith(c, props);
    if (head === null || example === null) return undefined;
    const start = `<${head.text}`;
    const given = `{({ ${[...new Set(members)].join(', ')} }) => `;
    const { name } = c;
    const { imports } = example;
    return slot === 'children'
      ? { name, opening: `${start}>${given}`, closing: `}</${name}>`, imports }
      : {
          name,
          opening: `${start} ${slot}=${given}`,
          closing: `}${example.code.slice(start.length)}`,
          imports,
        };
  };

  const found = new Map<string, Handed>();
  for (const c of described) {
    const props = propsOf.get(c.name) ?? [];
    const missing = props.filter((p) => !p.optional && headWith(c.name, [p]) === null);
    for (const { key, prop: slot } of missing[0]?.handedBy ?? []) {
      const giver = byKey.get(key);
      if (giver === undefined || familyOf(giver.name, names) !== familyOf(c.name, names)) continue;
      const members = missing.flatMap(({ name, handedBy = [] }) => {
        const fit = handedBy.filter((one) => one.key === key && one.prop === slot);
        return (fit.find((one) => one.member === name) ?? fit[0])?.member ?? [];
      });
      if (members.length < missing.length) continue;
      const holder = holding(giver, slot, members);
      const part = exampleWith(
        c,
        props.filter((p) => !missing.includes(p)),
      );
      if (holder === undefined || part === null) continue;
      const attrs = missing.map(({ name }, index) => ` ${name}={${members[index]}}`).join('');
      found.set(c.name, { holder, part: { ...part, code: withAttrs(c.name, part.code, attrs) } });
      break;
    }
  }
  return found;
}
