// A prop as the description holds it: its kind from what its type takes, and its fields from the
// facts and its doc tags.

import type { DescribedProp } from '../../described.ts';
import type { DocTag, PropFacts, TypeFacts } from '../../type-facts.ts';
import { summaryOf } from './words.ts';

export function propType(type: TypeFacts): Pick<DescribedProp, 'type' | 'values' | 'open'> {
  if (type.elementType) return { type: 'component' };
  if (type.node) return { type: 'node' };
  if (type.element) return { type: 'element' };
  const { literals, kinds, unknown, enumeration } = type;
  // `any` fits a string and an object: its kinds do not say what it takes.
  if (unknown && !enumeration) return { type: 'union' };
  if (literals.length > 0) {
    if (kinds.length === 0) return { type: 'enum', values: literals };
    if (kinds.every((kind) => kind === 'string' || kind === 'number')) {
      return { type: 'enum', values: literals, open: true };
    }
    return { type: 'union' };
  }
  const [only] = kinds;
  if (kinds.length !== 1 || only === undefined || only === 'other') return { type: 'union' };
  // `number` would say that it takes any.
  if (type.number !== undefined) return { type: 'union' };
  return { type: only === 'callable' ? 'callback' : only };
}

/** It takes an element. One fits a plain object or a record too, which an empty object fits and a slot does not. */
export const isSlot = ({ node, takesElement, takesEmpty }: TypeFacts): boolean =>
  node || (takesElement && !takesEmpty);

/** It stands for every prop whose name has a form (`cell-*`), so nothing is written under it. */
export const isForm = (name: string): boolean => name.includes('*');

/** The kinds that do not say what a prop takes: which types, items, members or arguments. */
const UNTOLD: DescribedProp['type'][] = ['array', 'callback', 'object', 'union'];

const tagText = (tags: DocTag[], name: string): string | undefined =>
  tags.find((tag) => tag.name === name)?.text.trim();

/** `@default`: a quoted text, `true`/`false`, a number; anything else is none. */
function defaultOf(tags: DocTag[]): string | number | boolean | undefined {
  const text = tagText(tags, 'default');
  if (text === undefined) return undefined;
  const quoted = /^(["'`])(.*)\1$/.exec(text);
  if (quoted) return quoted[2];
  if (text === 'true') return true;
  if (text === 'false') return false;
  return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : undefined;
}

export function describeProp(facts: PropFacts): DescribedProp {
  const resolved = propType(facts.type);
  const tagged = defaultOf(facts.tags);
  // A default the type does not take is dropped: an enum's value list, or `false` as its off state.
  const takes =
    tagged === undefined ||
    resolved.type !== 'enum' ||
    (resolved.open
      ? typeof tagged !== 'boolean'
      : typeof tagged === 'string' && resolved.values?.includes(tagged));
  const value = takes ? tagged : undefined;
  const description = summaryOf(facts);
  const untold = resolved.open ?? UNTOLD.includes(resolved.type);
  return {
    name: facts.name,
    ...resolved,
    ...(facts.optional ? {} : { required: true as const }),
    ...(value === undefined ? {} : { default: value }),
    ...(tagText(facts.tags, 'deprecated') === undefined ? {} : { deprecated: true as const }),
    ...(description === '' ? {} : { description }),
    ...(untold && facts.takes !== undefined ? { takes: facts.takes } : {}),
  };
}
