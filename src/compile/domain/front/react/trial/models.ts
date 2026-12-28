// A component's own models and the method that shows it: what a person's page switches or calls to
// see it, tried right after the compiled examples; and the model of a parent that chooses one of its
// parts. A model is a prop `x` with a callback `onUpdateX` beside it, as Vue names the event of one.

import type { DescribedComponent, DescribedExample, DescribedProp } from '../../../described.ts';
import { cap } from '../component.ts';
import { enumValue, kindValue } from '../values.ts';
import { inWords } from '../words.ts';
import { wrapped } from './chains.ts';
import { tagOf } from './elements.ts';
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

/** The value of the model `p` of `c` by its kind, as an attribute, a number for one no type settles; '' for a kind with none to write. */
function given(c: DescribedComponent, p: DescribedProp): string {
  const own = p.type === 'enum' ? enumValue(p) : undefined;
  const kind = c.open.includes(`props.${p.name}`) ? 'number' : p.type;
  const value = own === undefined ? kindValue(kind, p.name) : `"${own}"`;
  if (value === undefined) return '';
  return value.startsWith('"') ? ` ${p.name}=${value}` : ` ${p.name}={${value}}`;
}

/** `code` with each optional model of `c` that is no boolean given a value; none when there is none to give. */
function valued(c: DescribedComponent, code: string): string[] {
  const attrs = modelsOf(c)
    .filter((p) => p.type !== 'boolean' && p.required !== true)
    .map((p) => given(c, p))
    .join('');
  return attrs === '' ? [] : [withAttrs(c.name, code, attrs)];
}

/** Every form the models of `c` give `code`: its `alone` and its opening have the same ones, in one order. */
export const modelForms = (c: DescribedComponent, code: string): string[] => [
  ...switched(c, code),
  ...valued(c, code),
];

/** Whether `c` has a prop of this name that is no flag. */
const holds = (c: DescribedComponent, name: string): boolean =>
  c.props.some((p) => p.name === name && p.type !== 'boolean');

/** The model by which `c` chooses one of its parts. */
const choiceOf = (c: DescribedComponent): string | undefined =>
  modelsOf(c).find((p) => p.type !== 'boolean' && ['modelValue', 'value'].includes(p.name))?.name;

/**
 * `example` of `c` in `chain` with one part chosen: the innermost of them with a `value` that is no
 * choice of its own, and each wrapper around it that chooses a part, hold the same value (the one
 * the part writes, else a word; in a list for one that chooses by a list), as a part whose value its
 * parent does not hold stays closed. Null when there is no such pair.
 */
export function withChoice(
  chain: DescribedComponent[],
  c: DescribedComponent,
  example: DescribedExample,
): Variant | null {
  const all = [...chain, c];
  const at = all.findLastIndex((one) => holds(one, 'value') && choiceOf(one) !== 'value');
  const part = all[at];
  if (part === undefined || !all.slice(0, at).some((one) => choiceOf(one) !== undefined)) {
    return null;
  }
  const codeOf = (one: DescribedComponent): string =>
    one === c ? example.code : (one.opening ?? '');
  const [, value = '"value"'] =
    /\svalue=("[^"]*"|\{[^{}]*\})/.exec(tagOf(part.name, codeOf(part))) ?? [];
  const given = (one: DescribedComponent, name: string): string => {
    const listed = one.props.some((p) => p.name === name && p.type === 'array');
    const held = listed ? `{[${value.replace(/^\{|\}$/g, '')}]}` : value;
    return withAttrs(one.name, withoutAttr(one.name, codeOf(one), name), ` ${name}=${held}`);
  };
  const wrappers = chain.map((one, i) => {
    const name = i === at ? 'value' : i < at ? choiceOf(one) : undefined;
    return name === undefined || one.opening === null ? one : { ...one, opening: given(one, name) };
  });
  return wrapped(wrappers, part === c ? { ...example, code: given(c, 'value') } : example);
}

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
