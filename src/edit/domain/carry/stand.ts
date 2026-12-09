// What an element carried into a thing stands in (plan 47): its ancestors in its own function,
// up to the root the function returns. A part takes part of its look from its parents (a
// context a parent renders, a table or a drawing around it, a rule of a parent's class), so the
// thing keeps the parents themselves: each one's opening tag with its attributes, every child but
// the one on the way to the element dropped. Pure, text in and text out.

import { elementSpan, parentOf } from '../structure/subtree.ts';
import { openAt } from '../tsx/tsx-reader.ts';
import type { Refusal } from '../types.ts';
import { literalize, type PlaceRead } from './literals.ts';

/** The skeleton's two halves: the thing holds `open`, the element, then `close`. */
export type Stand = { open: string; close: string };

type StandInput = {
  text: string;
  /** The element's `<`. */
  at: number;
  /** The values the page's copy had in the ancestors' places, at each ancestor's `<`. */
  reads: readonly PlaceRead[];
  kitNames: ReadonlySet<string>;
  drawnWith: readonly string[];
};

/** A value written where the element stood in a prop, so the prop's other code goes. */
const HOLE = '{0}';

/**
 * The halves of the ancestor at `parent` around `inner` (the next one down, or the element): its
 * opening tag with each `{…}` that reads a name the thing cannot bind written as a literal; when
 * `inner` is in one of its props, that prop holds the element alone.
 */
function halvesOf(input: StandInput, parent: number, inner: number): Stand | { refused: Refusal } {
  const { text } = input;
  if (text.charAt(parent + 1) === '>') return { open: '<>', close: '</>' };
  const open = openAt(text, parent);
  const span = elementSpan(text, parent);
  if (open === null || span === null) return { refused: 'not-found' };
  const closing = open.selfClosing ? '' : `</${open.name}>`;
  const prop = open.attrs.find(
    (attr) => attr.value !== null && attr.value.start <= inner && inner < attr.value.end,
  );
  const value = prop?.value ?? null;
  const tag =
    value === null
      ? text.slice(parent, open.end)
      : text.slice(parent, value.start) + HOLE + text.slice(value.end, open.end);
  const alone = tag + closing;
  const made = literalize({
    text: text.slice(0, parent) + alone + text.slice(span.end),
    span: { start: parent, end: parent + alone.length },
    reads: input.reads.filter((read) => read.at === parent),
    path: undefined,
    kitNames: input.kitNames,
    drawnWith: input.drawnWith,
  });
  if ('refused' in made) return made;
  const { source } = made;
  if (prop === undefined) {
    return { open: source.slice(0, source.length - closing.length), close: closing };
  }
  const hole = openAt(source, 0)?.attrs.find((attr) => attr.name === prop.name)?.value;
  if (hole === undefined || hole === null) return { refused: 'not-found' };
  return { open: source.slice(0, hole.start + 1), close: source.slice(hole.end - 1) };
}

/**
 * The skeleton the element at `at` stands in: its ancestors in its own function, outermost
 * first, closed in the reverse order. `null` for the root of its function, which has none.
 */
export function standOf(input: StandInput): Stand | { refused: Refusal } | null {
  const opens: string[] = [];
  const closes: string[] = [];
  let inner = input.at;
  for (let parent = parentOf(input.text, inner); parent !== null; ) {
    const made = halvesOf(input, parent, inner);
    if ('refused' in made) return made;
    opens.unshift(made.open);
    closes.push(made.close);
    inner = parent;
    parent = parentOf(input.text, inner);
  }
  return opens.length === 0 ? null : { open: opens.join(''), close: closes.join('') };
}
