// The trial of a kit's examples: which variants of a component's example the catalog draws next,
// round after round, and which one each component keeps.

import type { DescribedComponent, DescribedExample, DescribedProvider } from '../../described.ts';
import { nameChain, nameParent } from './family.ts';
import { NO_TEXT, PARENT_TAGS } from './html-content.ts';

/** What the catalog drew of one variant. */
export type Drawing = {
  /** The page marked the example shown: nothing threw past the boundary. */
  shown: boolean;
  /** No page error, console error or failed request. */
  clean: boolean;
  /** Kit name to the tag (lower case) of the element its mark landed on, for the names the variant writes that the page shows. */
  tags: Record<string, string>;
};

/** One example to draw, with the wrappers around the component, outermost first: [] when it stands alone. */
export type Variant = { example: DescribedExample; chain: string[] };

export type Tried = Variant & { drawing: Drawing };

/** Per component name, every variant drawn so far with what it drew, in the order tried; round 0 is its compiled example. */
export type Trial = Map<string, Tried[]>;

/** The failing components a provider is judged on: 24 pages tell a page provider from none at a small cost. */
export const PROVIDER_SAMPLE = 24;

/** The wrappers of a chain that hold an element: one whose opening is null is left out. */
const wrappersOf = (chain: DescribedComponent[]): { name: string; opening: string }[] =>
  chain.flatMap((c) => (c.opening === null ? [] : [{ name: c.name, opening: c.opening }]));

/** `inner` in each wrapper's opening, outermost first; the wrappers' imports, then the inner's, each once. */
export function inChain(chain: DescribedComponent[], inner: DescribedExample): DescribedExample {
  const wrappers = wrappersOf(chain);
  const closing = wrappers.map((w) => `</${w.name}>`).reverse();
  return {
    title: inner.title,
    code: `${wrappers.map((w) => w.opening).join('')}${inner.code}${closing.join('')}`,
    imports: [...new Set([...wrappers.map((w) => w.name), ...inner.imports])],
  };
}

const wrapped = (chain: DescribedComponent[], inner: DescribedExample): Variant => ({
  example: inChain(chain, inner),
  chain: wrappersOf(chain).map((w) => w.name),
});

/** Round 0: each component's compiled example; a part that shows its parent's whole has that parent as its chain. */
export function firstRound(components: DescribedComponent[]): Map<string, Variant[]> {
  const round = new Map<string, Variant[]>();
  for (const c of components) {
    const example = c.example;
    if (example === null) continue;
    const parent = components.find(
      (p) => p.parts.includes(c.name) && p.example?.code === example.code,
    );
    round.set(c.name, [{ example, chain: parent === undefined ? [] : [parent.name] }]);
  }
  return round;
}

/** Each component's first variant that drew shown and clean. */
function chosenVariants(components: DescribedComponent[], trial: Trial): Map<string, Tried> {
  const chosen = new Map<string, Tried>();
  for (const c of components) {
    const tried = trial.get(c.name)?.find((t) => t.drawing.shown && t.drawing.clean);
    if (tried !== undefined) chosen.set(c.name, tried);
  }
  return chosen;
}

/** Each component's tag: the first any drawing gave for its name, its own variants' first, then the others' in kit order. */
function tagsOf(components: DescribedComponent[], trial: Trial): Map<string, string> {
  const all = components.flatMap((c) => trial.get(c.name) ?? []);
  const tags = new Map<string, string>();
  for (const c of components) {
    const tag = [...(trial.get(c.name) ?? []), ...all]
      .map((t) => t.drawing.tags[c.name])
      .find((found) => found !== undefined);
    if (tag !== undefined) tags.set(c.name, tag);
  }
  return tags;
}

const commonPrefix = (a: string, b: string): number => {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n;
};

/**
 * The wrappers an element of `tag` needs to stand in, outermost first, each a component whose
 * tag is the needed one: the longest common prefix with `name`, then the shortest name, then kit
 * order. Undefined when a needed tag has no component.
 */
function htmlChain(
  name: string,
  tag: string,
  components: DescribedComponent[],
  tags: Map<string, string>,
): DescribedComponent[] | undefined {
  const parents = PARENT_TAGS[tag];
  if (parents === undefined) return [];
  for (const parentTag of parents) {
    let best: DescribedComponent | undefined;
    for (const w of components) {
      if (tags.get(w.name) !== parentTag) continue;
      const better =
        best === undefined ||
        commonPrefix(w.name, name) > commonPrefix(best.name, name) ||
        (commonPrefix(w.name, name) === commonPrefix(best.name, name) &&
          w.name.length < best.name.length);
      if (better) best = w;
    }
    if (best === undefined) continue;
    const outer = htmlChain(name, parentTag, components, tags);
    if (outer !== undefined) return [...outer, best];
  }
  return undefined;
}

/** The variants to draw next, per component, in the order tried: only for components none of whose variants drew shown and clean, each variant at most once. Empty when the trial is done. */
export function nextRound(components: DescribedComponent[], trial: Trial): Map<string, Variant[]> {
  const names = components.map((c) => c.name);
  const byName = new Map(components.map((c) => [c.name, c]));
  const of = (chain: string[]): DescribedComponent[] => chain.flatMap((n) => byName.get(n) ?? []);
  const parents = new Map(names.map((n) => [n, nameParent(n, names)]));
  const chosen = chosenVariants(components, trial);
  const tags = tagsOf(components, trial);
  const round = new Map<string, Variant[]>();
  for (const c of components) {
    if (chosen.has(c.name)) continue;
    const seen = new Set((trial.get(c.name) ?? []).map((t) => t.example.code));
    const fresh = (variants: Variant[]): Variant[] =>
      variants.filter((v) => {
        if (seen.has(v.example.code)) return false;
        seen.add(v.example.code);
        return true;
      });
    const tag = tags.get(c.name);
    // What a wrapper holds: an element that takes no text holds its bare form.
    const held = tag !== undefined && NO_TEXT.has(tag) ? c.bare : c.alone;
    const own: Variant[] = [];
    if (c.alone !== null) own.push({ example: c.alone, chain: [] });
    if (c.bare !== null) own.push({ example: c.bare, chain: [] });
    if (held !== null) {
      // The HTML chain, for an element that stands only in certain others.
      const table =
        tag === undefined || PARENT_TAGS[tag] === undefined
          ? undefined
          : htmlChain(c.name, tag, components, tags);
      if (table !== undefined) own.push(wrapped(table, held));
      own.push(wrapped(of(nameChain(c.name, names)), held));
    }
    let next = fresh(own);
    const parent = parents.get(c.name);
    if (next.length === 0 && held !== null && parent !== undefined) {
      // Siblings, once the component's own variants are drawn: inside each that drew.
      next = fresh(
        components.flatMap((s) => {
          const drew = chosen.get(s.name);
          return s.name === c.name || parents.get(s.name) !== parent || drew === undefined
            ? []
            : [wrapped([...of(drew.chain), s], held)];
        }),
      );
    }
    if (next.length > 0) round.set(c.name, next);
  }
  return round;
}

/** Each component's example after the trial; null when none drew: the compiled one stays and `example` is open. */
export function chosenExamples(
  components: DescribedComponent[],
  trial: Trial,
): Map<string, DescribedExample | null> {
  const chosen = chosenVariants(components, trial);
  const tags = tagsOf(components, trial);
  const examples = new Map<string, DescribedExample | null>();
  for (const c of components) {
    const own = chosen.get(c.name);
    const tag = tags.get(c.name);
    // An element that takes no text, drawn bare, shows nothing: a parent's example holds its parts.
    const empty =
      own !== undefined &&
      own.chain.length === 0 &&
      own.example.code === c.bare?.code &&
      tag !== undefined &&
      NO_TEXT.has(tag);
    if (own !== undefined && !empty) {
      examples.set(c.name, own.example);
      continue;
    }
    const holder = components.map((h) => chosen.get(h.name)).find((t) => t?.chain.includes(c.name));
    examples.set(c.name, holder?.example ?? own?.example ?? null);
  }
  return examples;
}

/** The failing components a provider is judged on: at most `PROVIDER_SAMPLE`, in kit order, none of the provider's own family. */
export function providerSample(provider: DescribedProvider, failing: string[]): string[] {
  const stem = provider.import.name.slice(0, -'Provider'.length);
  return failing.filter((name) => !name.startsWith(stem)).slice(0, PROVIDER_SAMPLE);
}
