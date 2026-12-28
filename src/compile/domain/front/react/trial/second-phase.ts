// Phase two of the trial, once phase one offers nothing, only to a component no chosen chain
// holds: variants that drawn earlier would take the place of an example phase one finds later. One
// that is `settled` gets only its own and its clean ones opened.

import type { DescribedComponent, DescribedExample } from '../../../described.ts';
import { SRC_SAMPLE } from '../values.ts';
import { inWords } from '../words.ts';
import { htmlChain, inChain, withLevels, wrapped, wrappedIn, wrappersOf } from './chains.ts';
import { asItem, filled, keyed } from './contents.ts';
import { elementsOf, heldIn } from './elements.ts';
import { enumValues } from './enum-values.ts';
import { childChains, pluralTwin } from './family.ts';
import { handedForms } from './handed.ts';
import { rewritten } from './holder.ts';
import { FETCHES, PARENT_TAGS } from './html-content.ts';
import { nested, nestedAlone } from './nesting.ts';
import type { Phase, Round, Tried, Variant } from './trial.ts';
import {
  opened,
  pushed,
  withAttrs,
  withButton,
  withColors,
  withFlags,
  withOwnColors,
  withOwnFlags,
  withOwnRequiredColors,
  withOwnSamples,
  withOwnZeros,
  withRequiredColors,
  withRequiredSamples,
  withSamples,
  withValue,
  withZeros,
} from './variants.ts';
import { settled } from './verdicts.ts';

/** The first of each distinct chain. */
function firstOfChains(tried: Tried[]): Tried[] {
  const seen = new Set<string>();
  return tried.filter(({ chain }) => {
    const key = chain.join();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** The last samples of `alone`, each alone and in the name chain: numbers 0, then its samples where no wrapper has a flag on, then those with a colour for each string. */
function sampledForms(
  c: DescribedComponent,
  alone: DescribedExample,
  family: DescribedComponent[],
): Variant[] {
  const zeros = withZeros(c, alone);
  const sampled = family.map(withOwnSamples);
  const colours = withSamples(c, withColors(c, alone));
  const coloured = family.map(withOwnColors).map(withOwnSamples);
  return [
    { example: zeros, chain: [] },
    wrapped(family.map(withOwnZeros), zeros),
    wrapped(sampled, alone),
    wrapped(sampled, withRequiredSamples(c, alone)),
    wrapped(sampled, withSamples(c, alone)),
    { example: colours, chain: [] },
    wrapped(coloured, colours),
    wrapped(coloured.map(withOwnFlags), colours),
    wrapped(family.map(withOwnRequiredColors), withRequiredColors(c, alone)),
  ];
}

/** `alone` with one item pushed or its method called, for each push of `c`, alone and in the name chain: it draws when the words of the item, or of the function that draws it, show. */
const pushes = (
  c: DescribedComponent,
  alone: DescribedExample,
  family: DescribedComponent[],
): Variant[] =>
  (c.pushes ?? [])
    .map((push) => pushed(c, alone.code, push))
    .flatMap((example) => [{ example, chain: [] }, wrapped(family, example)])
    .map((variant) => ({ ...variant, shows: inWords(c.name) }));

/**
 * `c` with what it does not require, each form alone and in `chain`: its full example, then its
 * `alone` with flags on, then with samples (what it requires first, then its optional numbers too),
 * whose chain has its wrappers' samples too.
 */
export function fullerForms(
  c: DescribedComponent,
  alone: DescribedExample,
  chain: DescribedComponent[],
): Variant[] {
  const examples = [...(c.full === null ? [] : [c.full]), withFlags(c, alone)];
  // Words first: a string is a source only where its words draw nothing.
  const worded = { ...c, props: c.props.filter((p) => p.type !== 'string') };
  const samples = [worded, c].map((one) => withRequiredSamples(one, alone));
  samples.push(withSamples(c, alone));
  return [
    ...examples.flatMap((example) => [{ example, chain: [] }, wrapped(chain, example)]),
    ...samples.flatMap((example) => [
      { example, chain: [] },
      wrapped(chain.map(withOwnSamples), example),
    ]),
  ];
}

export function secondPhase(round: Round, c: DescribedComponent, tried: Tried[]): Phase {
  const { kit, names, of, tags, inner, inChains } = round;
  if (inChains.has(c.name)) return { own: [], rest: [] };
  const { tag, held, family } = round.shapeOf(c);
  const own: Variant[] = handedForms(round, c);
  // An element that fetches a file draws clean only with one named.
  if (c.alone !== null && tag !== undefined && FETCHES.has(tag)) {
    const code = withAttrs(c.name, c.alone.code, ` src="${SRC_SAMPLE}"`);
    own.push({ example: { ...c.alone, code }, chain: [] });
  }
  // The name chain with the elements the table model puts between its table parts and this one.
  if (held !== null) {
    own.push(wrappedIn(withLevels(wrappersOf(family), c.name, tag, kit, tags), held));
  }
  // The HTML chain with the bare element where no component draws a level.
  const bareTable =
    tag === undefined || PARENT_TAGS[tag] === undefined
      ? undefined
      : htmlChain(c.name, tag, kit, tags, inner, true);
  if (held !== null && bareTable !== undefined) own.push(wrappedIn(bareTable, held));
  // The last resort, in the name chain with its optional booleans on.
  const flagged = family.map(withOwnFlags);
  if (c.alone !== null) own.push(...fullerForms(c, c.alone, flagged));
  // Opened as a person opens it: each variant that showed clean with the initial state of each
  // component it writes on (none written changes nothing, and fresh drops it).
  const shown = tried.filter((t) => t.drawing.shown);
  const clean = shown.filter((t) => t.drawing.clean);
  const cleanOpened = clean.map((t) => rewritten(t, opened(of(t.example.imports), t.example)));
  if (settled(tried, c.name)) return { own, rest: cleanOpened };
  // The rest, a simpler form first. In the chain of each part named after it.
  const rest: Variant[] =
    held === null ? [] : childChains(c.name, names).map((chain) => wrapped(of(chain), held));
  if (c.opening !== null) rest.push(...around(round, c));
  rest.push(...asItem(round, c), ...nested(round, c));
  if (c.alone !== null) rest.push(...sampledForms(c, c.alone, family));
  // Opened, then its button with its flags on, alone and in the flagged name chain. A right-click or
  // an opened item list is not covered.
  rest.push(...cleanOpened);
  const button = withButton(c);
  if (button !== null) {
    const on = withFlags(c, button);
    rest.push({ example: on, chain: [] }, wrapped(flagged, on));
  }
  // Its own flags in each chain it showed clean in, then a key there and where it holds elements.
  const chained = (t: Tried): boolean => t.chain.length > 0;
  const holds = (t: Tried): boolean => elementsOf(heldIn(c.name, t.example.code)).length > 0;
  rest.push(
    ...firstOfChains(clean.filter(chained)).map((t) => rewritten(t, withFlags(c, t.example))),
    ...[...firstOfChains(shown.filter(chained)), ...firstOfChains(shown.filter(holds))].map((t) =>
      rewritten(t, keyed(c, t.example)),
    ),
  );
  const firsts = firstOfChains(tried);
  rest.push(...enumValues(round, c, firsts), ...filled(round, c, firsts));
  if (c.alone !== null) rest.push(...pushes(c, c.alone, family));
  rest.push(...lastForms(c, family), ...nestedAlone(round, c));
  return { own, rest };
}

/**
 * The last of all, alone and in the name chain: the component written from its types alone
 * (`last`: its required props, then its optional ones too, that one with its flags on), then its
 * `alone` with the polymorphic prop `"div"`. Last, as phase one's holders put a form that missed a
 * context inside what provides it first.
 */
function lastForms(c: DescribedComponent, family: DescribedComponent[]): Variant[] {
  const examples = c.last.map((example, i) => (i === 1 ? withFlags(c, example) : example));
  const prop = c.polymorphic?.prop;
  if (c.alone !== null && prop !== undefined) {
    examples.push({ ...c.alone, code: withValue(c, c.alone.code, prop, 'div') });
  }
  return examples.flatMap((example) => [{ example, chain: [] }, wrapped(family, example)]);
}

/** `c` holding each component that read a context its shown drawing provides, then around each name child's chosen example whose chain does not hold it already. */
function around(round: Round, c: DescribedComponent): Variant[] {
  const { kit, names, parents, chosen, shownOf } = round;
  const provides = new Set(shownOf(c.name).flatMap((d) => d.provides[c.name] ?? []));
  const holding = kit.flatMap((m) =>
    m.name === c.name ||
    m.alone === null ||
    !shownOf(m.name).some((d) => d.misses[m.name]?.some((id) => provides.has(id)))
      ? []
      : [{ example: inChain([c], m.alone), chain: [] }],
  );
  const children = kit.flatMap((m) => {
    const drew = chosen.get(m.name);
    const child = parents.get(m.name) === c.name || pluralTwin(m.name, names) === c.name;
    return !child || drew === undefined || drew.chain.includes(c.name)
      ? []
      : [{ example: inChain([c], drew.example), chain: [] }];
  });
  return [...holding, ...children];
}
