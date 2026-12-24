// A component's own models and the method that shows it: what a person's page switches or calls to
// see it, tried right after the compiled examples. A model is a prop `x` with a callback `onUpdateX`
// beside it, as Vue names the event of one.

import type { DescribedComponent, DescribedProp } from '../../../described.ts';
import { cap } from '../component.ts';
import { enumValue, kindValue } from '../values.ts';
import { inWords } from '../words.ts';
import type { Round, Variant } from './trial.ts';
import { pushed, withAttrs, withoutAttr } from './variants.ts';
import { shownClean } from './verdicts.ts';

const modelsOf = ({ props }: DescribedComponent): DescribedProp[] =>
  props.filter((p) => props.some((q) => q.name === `onUpdate${cap(p.name)}`));

/** `code` with one boolean model of `c` on, once for each. */
const switched = (c: DescribedComponent, code: string): string[] =>
  modelsOf(c)
    .filter((p) => p.type === 'boolean')
    .map((p) => withAttrs(c.name, withoutAttr(c.name, code, p.name), ` ${p.name}`));

/** The value of a model by its kind, as an attribute; '' for a kind with none to write. */
function given(p: DescribedProp): string {
  const own = p.type === 'enum' ? enumValue(p) : undefined;
  const value = own === undefined ? kindValue(p.type, p.name) : `"${own}"`;
  if (value === undefined) return '';
  return value.startsWith('"') ? ` ${p.name}=${value}` : ` ${p.name}={${value}}`;
}

/** `code` with each optional model of `c` that is no boolean given a value; none when there is none to give. */
function valued(c: DescribedComponent, code: string): string[] {
  const attrs = modelsOf(c)
    .filter((p) => p.type !== 'boolean' && p.required !== true)
    .map(given)
    .join('');
  return attrs === '' ? [] : [withAttrs(c.name, code, attrs)];
}

/** Every form the models of `c` give `code`: its `alone` and its opening have the same ones, in one order. */
export const modelForms = (c: DescribedComponent, code: string): string[] => [
  ...switched(c, code),
  ...valued(c, code),
];

/**
 * For each component of `taking` with no clean drawing that shows its mark in a box: its `alone` with
 * each boolean model on, then, when nothing showed clean, with its other models given, then with its
 * own method called. Not covered: a model whose type is a union or an object.
 */
export function modelRound(
  { trial, kit }: Round,
  taking: ReadonlySet<string>,
): Map<string, Variant[]> {
  const round = new Map<string, Variant[]>();
  for (const c of kit) {
    const { alone } = c;
    const tried = trial.get(c.name) ?? [];
    const clean = tried.filter((t) => shownClean(t.drawing));
    if (alone === null || !taking.has(c.name)) continue;
    if (clean.some((t) => t.drawing.drawn.includes(c.name))) continue;
    const codes = clean.length === 0 ? modelForms(c, alone.code) : switched(c, alone.code);
    const variants: Variant[] = [
      ...codes.map((code) => ({ example: { ...alone, code }, chain: [], model: true as const })),
      ...(c.pushes ?? [])
        .filter((push) => push.of === 'ref')
        .map((push) => ({
          example: pushed(c, alone.code, push),
          chain: [],
          model: true as const,
          shows: inWords(c.name),
        })),
    ].filter((one) => !tried.some((t) => t.example.code === one.example.code));
    if (variants.length > 0) round.set(c.name, variants);
  }
  return round;
}
