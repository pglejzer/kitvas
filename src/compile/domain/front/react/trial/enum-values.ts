// The other values of the enums a variant writes, or that its error asks for.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { tagOf } from './elements.ts';
import { nameParent } from './family.ts';
import { rewritten } from './holder.ts';
import type { Round, Tried, Variant } from './trial.ts';
import { withAttrs, withValue } from './variants.ts';

/**
 * `example` with each optional boolean of `w` alone on, then with each value of each optional enum of
 * `w`, one prop at a time, where `example` writes the element of `w`.
 */
export function propStates(w: DescribedComponent, example: DescribedExample): DescribedExample[] {
  const tag = tagOf(w.name, example.code);
  if (tag === '') return [];
  const optional = w.props.filter((p) => p.required !== true);
  return [
    ...optional
      .filter((p) => p.type === 'boolean' && !new RegExp(` ${p.name}(?=[\\s>/=])`).test(tag))
      .map((p) => ({ ...example, code: withAttrs(w.name, example.code, ` ${p.name}`) })),
    ...optional.flatMap((p) =>
      p.type === 'enum'
        ? (p.values ?? []).map((value) => ({
            ...example,
            code: withValue(w, example.code, p.name, value),
          }))
        : [],
    ),
  ];
}

/**
 * For a component no example can be written for (`alone` is null) whose name parent draws it in one
 * of its states: the parent's chosen example, else its `alone`, in each state `propStates` gives.
 * Not covered: a state that needs two props of the parent at once.
 */
export function inParentStates(
  c: DescribedComponent,
  kit: {
    names: string[];
    byName: Map<string, DescribedComponent>;
    chosen: Map<string, Tried>;
  },
): Variant[] {
  const name = c.alone === null ? nameParent(c.name, kit.names) : undefined;
  const parent = name === undefined ? undefined : kit.byName.get(name);
  const drew = name === undefined ? undefined : kit.chosen.get(name);
  const base = drew?.example ?? parent?.alone;
  if (parent === undefined || base === null || base === undefined) return [];
  return propStates(parent, base).map((example) => ({
    example,
    chain: drew?.chain ?? [],
    ...(drew?.opens === true ? { opens: true as const } : {}),
  }));
}

/**
 * Each of `tried` once with each other value of each required enum of `c` and of its wrappers, and with
 * each value of an optional one that its first error names as a word. A value of two words, and two
 * enums that must change together, are not covered.
 */
export function enumValues(round: Round, c: DescribedComponent, tried: Tried[]): Variant[] {
  return tried.flatMap((t) => {
    const { example, chain, drawing } = t;
    const words = (drawing.errors[0] ?? '').split(/[^\w-]+/);
    return [...round.of(chain), c].flatMap((m) =>
      m.props.flatMap((p) =>
        (p.values ?? [])
          .filter((value) => p.required === true || words.includes(value))
          .filter((value) => !tagOf(m.name, example.code).includes(` ${p.name}="${value}"`))
          .map((value) => withValue(m, example.code, p.name, value))
          .map((code) => rewritten(t, { ...example, code })),
      ),
    );
  });
}
