// Phase one of the trial: a component's own variants, then inside what provides a context it missed
// or what its error names, inside and beside each sibling that drew, in the place of its item, under
// each other parent its name may have, inside each holder as that one drew, and, for one passed on
// from another package, inside each component of that package that holds an element.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { inWords } from '../words.ts';
import {
  closest,
  htmlChain,
  outOfChain,
  outsideInteractive,
  wrapped,
  wrappedIn,
  wrappersOf,
} from './chains.ts';
import { elementsOf, heldIn } from './elements.ts';
import { nameChain, otherParents, pluralTwin } from './family.ts';
import { inDrawn, replacing, withChild } from './holder.ts';
import { NO_TEXT, PARENT_TAGS } from './html-content.ts';
import { inOpenSibling } from './nesting.ts';
import type { Phase, Round, Tried, Variant } from './trial.ts';
import {
  withAttrs,
  withButton,
  withDates,
  withOwnFlags,
  withOwnSamples,
  withSamples,
  withStrings,
} from './variants.ts';
import { settled } from './verdicts.ts';

/** The words of a name in any order, as one text. */
const wordsOf = (name: string): string =>
  inWords(name).toLowerCase().split(/[ -]/).sort().join(' ');

/** The kit names that errors name: a capitalised name of the same words, in any order, or a tag. */
function namedIn(errors: string[], names: string[]): string[] {
  const written = errors.join('\n').match(/\b[A-Z]\w*|\b[a-z]\w*(?:-\w+)+/g);
  if (written === null) return [];
  const said = new Set(written.map(wordsOf));
  return names.filter((name) => said.has(wordsOf(name)));
}

/**
 * The contexts a variant of `c` missed: when it did not show, the last one read that another
 * component provides (the read that threw, or one of those read before a render that threw);
 * when it showed, each one `c` itself read with its default, or every one of the page when React never
 * mounted `c`: what holds it may leave it out for want of one.
 */
export function missedBy(
  { providing }: Round,
  c: DescribedComponent,
  { drawing }: Tried,
): number[] {
  const { shown, missing, misses, rendered } = drawing;
  if (!shown) {
    return missing.filter((id) => providing.get(id)?.some((name) => name !== c.name)).slice(-1);
  }
  return c.name in rendered ? (misses[c.name] ?? []) : missing;
}

/** In how many of its providers a context may not help before the others are not asked. */
const HELPLESS = 3;

/** What came of `c` where it was mounted: the error that spoiled the page and the element it drew. */
const fate = (c: DescribedComponent, { drawing }: Tried): string =>
  `${drawing.errors[0] ?? ''}|${drawing.rendered[c.name]}`;

/**
 * The components that provide the context `id`, which `c` missed. None once `c` stood in `HELPLESS`
 * of them and came to what it does without it, as what it lacks is not that context: where a base
 * they all extend provides it, that is every component of the kit.
 */
function providersOf(round: Round, c: DescribedComponent, id: number): string[] {
  const mounted = (round.trial.get(c.name) ?? []).filter((t) => c.name in t.drawing.rendered);
  const without = new Set(
    mounted.filter((t) => missedBy(round, c, t).includes(id)).map((t) => fate(c, t)),
  );
  const all = round.providing.get(id) ?? [];
  const helpless = mounted.filter(
    (t) =>
      !missedBy(round, c, t).includes(id) &&
      t.chain.some((n) => all.includes(n)) &&
      without.has(fate(c, t)),
  );
  return helpless.length < HELPLESS ? all : [];
}

/**
 * A variant inside each component that provides a context it missed (`missedBy`). Never one its code
 * already holds (its imports name the chain's wrappers too), and none of a context its chain already
 * holds a provider of: the nearest provider wins. In its name chain, or alone, it is tried inside each
 * component its errors name too, and each holder stands at every depth of the chain, outermost first,
 * then innermost with its optional booleans on. Deeper in, only one that threw goes on, innermost, and
 * not one in an open sibling of a large family (`inOpenSibling`): a level above that misses a second
 * context, and a part that threw on a page that shows, are left to the late rounds (`inMissed`).
 */
function inHolders(round: Round, c: DescribedComponent, t: Tried): Variant[] {
  const { chosen, names, of, tags } = round;
  const { tag, family } = round.shapeOf(c);
  const { shown, errors } = t.drawing;
  const inside = outOfChain(of(t.chain), t.example);
  const placed = t.chain.every((n) => family.some((f) => f.name === n));
  if (inside === undefined || (shown && !placed) || inOpenSibling(round, c, t.chain)) return [];
  const providers = missedBy(round, c, t).flatMap((id) => {
    const all = providersOf(round, c, id);
    return t.chain.some((n) => all.includes(n)) ? [] : all;
  });
  const named = placed ? namedIn(errors, names) : [];
  const holders = of([...new Set([...providers, ...named])]).filter(
    (h) => !inside.imports.includes(h.name),
  );
  const at = (holder: DescribedComponent, depth: number): Variant => {
    const around = (chosen.get(holder.name)?.chain ?? []).filter((n) => !t.chain.includes(n));
    const outer = of([...t.chain.slice(0, depth), ...around]);
    const chain = [...outer, holder, ...of(t.chain.slice(depth))];
    return wrapped(outsideInteractive(chain, tag, tags), inside);
  };
  const innermost = t.chain.length;
  if (!placed) return holders.map((h) => at(h, innermost));
  return [
    ...holders.flatMap((h) => [...t.chain.keys(), innermost].map((depth) => at(h, depth))),
    ...holders.map((h) => at(withOwnFlags(h), innermost)),
  ];
}

/** `code` with the one id every example writes on the first element of `c`, when `c` takes an id and `code` writes none. */
const withId = (c: DescribedComponent, code: string): string =>
  c.props.some((p) => p.name === 'id') && !code.includes(' id=')
    ? withAttrs(c.name, code, ' id="id"')
    : code;

/** The components that drew whose name parent is `parent`, but `c`. */
export const siblingsOf = (
  { kit, parents, chosen }: Round,
  c: DescribedComponent,
  parent: string | undefined,
): DescribedComponent[] =>
  kit.filter(
    (s) =>
      parent !== undefined &&
      parents.get(s.name) === parent &&
      s.name !== c.name &&
      chosen.has(s.name),
  );

/** `held` inside each sibling that drew under `parent`, in the chain `family`, a level the sibling drew in written once. */
function inSiblings(
  round: Round,
  c: DescribedComponent,
  held: DescribedExample,
  parent: string | undefined,
  family: DescribedComponent[],
): Variant[] {
  const { of, chosen, tags } = round;
  const { tag } = round.shapeOf(c);
  return siblingsOf(round, c, parent).map((s) => {
    const drew = chosen.get(s.name)?.chain ?? [];
    const outer = family.filter((f) => !drew.includes(f.name));
    return wrapped(outsideInteractive([...outer, ...of(drew), s], tag, tags), held);
  });
}

/**
 * `held` in the chain `family` right after what each other component drew there, both with one id: a
 * part may show only beside the one that names it.
 */
function beside(
  round: Round,
  c: DescribedComponent,
  held: DescribedExample,
  family: DescribedComponent[],
): Variant[] {
  const { kit, chosen } = round;
  const around = wrappersOf(family).map((w) => w.name);
  if (around.length === 0) return [];
  return kit.flatMap((m) => {
    const drew = chosen.get(m.name);
    if (drew === undefined || drew.chain.includes(c.name)) return [];
    const inside = around.every((n, i) => drew.chain[i] === n)
      ? outOfChain(family, drew.example)
      : undefined;
    if (inside === undefined) return [];
    const code = `${withId(m, inside.code)}${withId(c, held.code)}`;
    return [wrapped(family, { ...inside, code, imports: [...inside.imports, ...held.imports] })];
  });
}

/** `held`, which holds another component's example (its item), in the place of the first such item in each chosen example that holds one. */
function asGroup(round: Round, c: DescribedComponent, held: DescribedExample): Variant[] {
  return round.kit.flatMap((item) => {
    const code = item.alone?.code;
    if (item.name === c.name || code === undefined || !held.code.includes(code)) return [];
    return replacing(round, c, item.name, code, held);
  });
}

/** React's words for an element that may not stand where it was put. */
const MISPLACED = /<(\w+)> cannot be a child of <(\w+)>/;

/**
 * A variant that showed, with an error that the element its function child returns may not stand
 * where it is put, once more with one that may: the `closest` component HTML's table model lets
 * stand there, else the bare element, holding the name in words.
 */
function inPlace(round: Round, c: DescribedComponent, t: Tried): Variant[] {
  const { kit, tags } = round;
  const child = heldIn(c.name, t.example.code);
  const [, refused = '', parent = ''] = MISPLACED.exec(t.drawing.errors.join('\n')) ?? [];
  const at = child.indexOf(`=> <${refused}>`);
  if (!t.drawing.shown || !child.startsWith('{') || at < 0) return [];
  const fits = (tag = ''): boolean => PARENT_TAGS[tag]?.includes(parent) === true;
  const own = closest(
    c.name,
    kit.filter((m) => fits(tags.get(m.name)) && round.shapeOf(m).held !== null),
  );
  const bare = Object.keys(PARENT_TAGS).findLast((tag) => fits(tag) && !NO_TEXT.has(tag));
  const made =
    (own === undefined ? null : round.shapeOf(own).held) ??
    (bare === undefined ? null : { code: `<${bare}>${inWords(c.name)}</${bare}>`, imports: [] });
  if (made === null) return [];
  return [withChild(t, child, `${child.slice(0, at)}=> ${made.code}}`, made.imports)];
}

/** React's words for a prop its element hands on to a child that is a plain element. */
const REFUSED = /does not recognize the `(\w+)` prop on a DOM element/;

/**
 * A variant that showed, with an error that a plain element it holds was handed a prop it does not
 * take, once more with that element given way to the `alone` of the `closest` other component that
 * declares the prop. Not covered: a prop no component of the kit declares.
 */
function inRefused(round: Round, c: DescribedComponent, t: Tried): Variant[] {
  const [, prop = ''] = REFUSED.exec(t.drawing.errors.join('\n')) ?? [];
  const child = heldIn(c.name, t.example.code);
  const plain = elementsOf(child).find((element) => /^<[a-z]/.test(element));
  if (!t.drawing.shown || prop === '' || plain === undefined) return [];
  const own = closest(
    c.name,
    round.kit.filter((m) => m.name !== c.name && m.props.some((p) => p.name === prop)),
  );
  const made = own?.alone ?? null;
  if (made === null) return [];
  return [
    withChild(
      t,
      child,
      child.replace(plain, () => made.code),
      made.imports,
    ),
  ];
}

/** What a page says of words where a date belongs: the browser's own words for it. */
const NO_DATE = /\bInvalid (?:time value|Date)\b|\bIntl\.RelativeTimeFormat\b/;

/** The first variant that failed for want of a date, with dates in place of its words. */
function dated(tried: Tried[]): Variant[] {
  const failed = tried.find((t) => t.drawing.errors.some((error) => NO_DATE.test(error)));
  if (failed === undefined) return [];
  const { example, chain } = failed;
  return withDates(example.code).map((code) => ({ example: { ...example, code }, chain }));
}

/** Phase one: its own variants, then, unless one of them `settled` it, the ones that need what other components drew. */
export function firstPhase(round: Round, c: DescribedComponent, tried: Tried[]): Phase {
  const { kit, names, of, parents, chosen, tags, inner } = round;
  const { tag, held, family } = round.shapeOf(c);
  const button = withButton(c);
  const own: Variant[] = [];
  if (c.alone !== null) own.push({ example: c.alone, chain: [] });
  if (c.bare !== null) own.push({ example: c.bare, chain: [] });
  if (button !== null) own.push({ example: button, chain: [] });
  if (held !== null) {
    // The HTML chain, for an element that stands only in certain others.
    const table =
      tag === undefined || PARENT_TAGS[tag] === undefined
        ? undefined
        : htmlChain(c.name, tag, kit, tags, inner, false);
    if (table !== undefined) own.push(wrappedIn(table, held));
    own.push(wrapped(family, held));
  }
  if (button !== null) own.push(wrapped(family, button));
  if (c.alone !== null) {
    const strings = withStrings(c, c.alone);
    own.push({ example: strings, chain: [] }, wrapped(family, strings));
  }
  // In the plural of its name, as a part stands in its list.
  const twin = pluralTwin(c.name, names);
  if (held !== null && twin !== undefined) {
    own.push(wrapped(of([...nameChain(twin, names), twin]), held));
  }
  if (settled(tried, c.name)) return { own, rest: [] };
  // One that showed reads the same contexts whatever it holds: the first of each chain says it all.
  const chains = new Set<string>();
  const missed = tried.filter((t) => {
    const chain = t.chain.join();
    if (!t.drawing.shown) return true;
    if (chains.has(chain)) return false;
    chains.add(chain);
    return true;
  });
  const rest = missed.flatMap((t) => inHolders(round, c, t));
  const replaced = [
    ...dated(tried),
    ...tried.flatMap((t) => [...inPlace(round, c, t), ...inRefused(round, c, t)]),
  ];
  if (held === null) return { own, rest: [...rest, ...replaced] };
  const parent = parents.get(c.name);
  rest.push(
    ...inSiblings(round, c, held, parent, family),
    ...beside(round, c, held, family),
    ...asGroup(round, c, held),
  );
  // The same places under each other parent its name may have.
  const others = otherParents(c.name, names);
  for (const other of others) {
    const chain = outsideInteractive(of([...nameChain(other, names), other]), tag, tags);
    rest.push(
      wrapped(chain, held),
      ...inSiblings(round, c, held, other, chain),
      ...beside(round, c, held, chain),
    );
  }
  // Inside each holder as it drew: its parents, what provides a context it missed, its siblings.
  const holders = new Set([
    ...family.slice(-1).map((f) => f.name),
    ...others,
    ...missed.flatMap((t) => missedBy(round, c, t)).flatMap((id) => providersOf(round, c, id)),
    ...[parent, ...others].flatMap((p) => siblingsOf(round, c, p).map((s) => s.name)),
  ]);
  rest.push(
    ...outsideInteractive(of([...holders]), tag, tags).flatMap((h) => {
      const drew = chosen.get(h.name);
      return drew === undefined || drew.example.imports.includes(c.name)
        ? []
        : inDrawn(h, drew, held);
    }),
    ...replaced,
    // One passed on from another package, inside each component of that package that holds an
    // element: as that one is, then both with their samples (a box needs its numbers).
    ...(c.outer ?? []).flatMap((o) => [
      wrapped([...family, o], held),
      wrapped([...family, withOwnSamples(o)], withSamples(c, held)),
    ]),
  );
  return { own, rest };
}
