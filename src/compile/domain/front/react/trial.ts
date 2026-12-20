// The trial of a kit's examples: which variants of a component's example the catalog draws next,
// round after round, and which one each component keeps.

import type { DescribedComponent, DescribedExample, DescribedProvider } from '../../described.ts';
import { nameChain, nameParent } from './family.ts';
import { NO_TEXT, PARENT_TAGS } from './html-content.ts';
import { inWords } from './words.ts';

/** What the catalog drew of one variant. */
export type Drawing = {
  /** The page marked the example shown: nothing threw past the boundary. */
  shown: boolean;
  /** No page error, console error or failed request. */
  clean: boolean;
  /** Kit name to the tag (lower case) of the element its mark landed on, for the names the variant writes that the page shows. */
  tags: Record<string, string>;
  /** The ids of the contexts the page read with no provider above, in read order: the last is the read that threw. */
  missing: number[];
  /** Kit name to the ids of the contexts whose provider stands nearest under it in the drawn tree. */
  provides: Record<string, number[]>;
  /** Kit name to the distinct tags (lower case) of the elements inside its element. */
  inner: Record<string, string[]>;
};

/** One example to draw, with the wrappers around the component, outermost first: [] when it stands alone. */
export type Variant = { example: DescribedExample; chain: string[] };

export type Tried = Variant & { drawing: Drawing };

/** Per component name, every variant drawn so far with what it drew, in the order tried; round 0 is its compiled example. */
export type Trial = Map<string, Tried[]>;

/** The failing components a provider is judged on: 24 pages tell a page provider from none at a small cost. */
export const PROVIDER_SAMPLE = 24;

/** The wrappers of a chain that hold an element, with the imports their opening needs (`alone`'s): one whose opening is null is left out. */
const wrappersOf = (
  chain: DescribedComponent[],
): { name: string; opening: string; imports: string[] }[] =>
  chain.flatMap((c) =>
    c.opening === null || c.alone === null
      ? []
      : [{ name: c.name, opening: c.opening, imports: c.alone.imports }],
  );

/** The code a chain's wrappers write before what they hold, outermost first, and after it. */
function edgesOf(chain: DescribedComponent[]): { opening: string; closing: string } {
  const wrappers = wrappersOf(chain);
  return {
    opening: wrappers.map((w) => w.opening).join(''),
    closing: wrappers
      .map((w) => `</${w.name}>`)
      .reverse()
      .join(''),
  };
}

/** `inner` in each wrapper's opening, outermost first; the wrappers' imports, then the inner's, each once. */
export function inChain(chain: DescribedComponent[], inner: DescribedExample): DescribedExample {
  const { opening, closing } = edgesOf(chain);
  return {
    title: inner.title,
    code: `${opening}${inner.code}${closing}`,
    imports: [...new Set([...wrappersOf(chain).flatMap((w) => w.imports), ...inner.imports])],
  };
}

/** What `inChain` wrapped in `chain`, its imports kept: undefined when the code does not start with the wrappers' openings and end with their closings. */
function outOfChain(
  chain: DescribedComponent[],
  example: DescribedExample,
): DescribedExample | undefined {
  const { opening, closing } = edgesOf(chain);
  const { code } = example;
  if (!code.startsWith(opening) || !code.endsWith(closing)) return undefined;
  return { ...example, code: code.slice(opening.length, code.length - closing.length) };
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

/** Each component's fact of one kind: the first any drawing gave for its name, its own variants' first, then the others' in kit order. */
function firstOf<T>(
  components: DescribedComponent[],
  trial: Trial,
  facts: (drawing: Drawing) => Record<string, T>,
): Map<string, T> {
  const all = components.flatMap((c) => trial.get(c.name) ?? []);
  const found = new Map<string, T>();
  for (const c of components) {
    const fact = [...(trial.get(c.name) ?? []), ...all]
      .map((t) => facts(t.drawing)[c.name])
      .find((f) => f !== undefined);
    if (fact !== undefined) found.set(c.name, fact);
  }
  return found;
}

const tagsOf = (components: DescribedComponent[], trial: Trial): Map<string, string> =>
  firstOf(components, trial, (drawing) => drawing.tags);

const commonPrefix = (a: string, b: string): number => {
  let n = 0;
  while (n < a.length && a[n] === b[n]) n++;
  return n;
};

/** Of `candidates`, the longest common prefix with `name`, then the shortest name, then kit order. */
function closest(name: string, candidates: DescribedComponent[]): DescribedComponent | undefined {
  let best: DescribedComponent | undefined;
  for (const w of candidates) {
    const better =
      best === undefined ||
      commonPrefix(w.name, name) > commonPrefix(best.name, name) ||
      (commonPrefix(w.name, name) === commonPrefix(best.name, name) &&
        w.name.length < best.name.length);
    if (better) best = w;
  }
  return best;
}

/**
 * The wrappers an element of `tag` needs to stand in, outermost first, each picked by `closest`:
 * a component whose tag is the needed one, with the wrappers that tag needs in turn; else one whose
 * element holds an element of that tag (`inner`), which stands for what holds it too. Undefined
 * when a needed tag has no component.
 */
function htmlChain(
  name: string,
  tag: string,
  components: DescribedComponent[],
  tags: Map<string, string>,
  inner: Map<string, string[]>,
): DescribedComponent[] | undefined {
  const parents = PARENT_TAGS[tag];
  if (parents === undefined) return [];
  for (const parentTag of parents) {
    const own = closest(
      name,
      components.filter((w) => tags.get(w.name) === parentTag),
    );
    const outer =
      own === undefined ? undefined : htmlChain(name, parentTag, components, tags, inner);
    if (own !== undefined && outer !== undefined) return [...outer, own];
    const holds = components.filter((w) => inner.get(w.name)?.includes(parentTag) === true);
    const holder = closest(name, holds);
    if (holder !== undefined) return [holder];
  }
  return undefined;
}

/** The element child: one focusable element holding the name in words, for a component that takes one element; the imports its opening needs. Null when it holds no element. */
const withButton = (c: DescribedComponent): DescribedExample | null =>
  c.opening === null || c.alone === null
    ? null
    : {
        title: 'Default',
        code: `${c.opening}<button type="button">${inWords(c.name)}</button></${c.name}>`,
        imports: c.alone.imports,
      };

/** `alone` with every optional string prop written by its name in words, right after the name. */
function withStrings(c: DescribedComponent, alone: DescribedExample): DescribedExample {
  const attrs = c.props
    .filter((p) => p.type === 'string' && p.required !== true)
    .map((p) => ` ${p.name}="${inWords(p.name)}"`)
    .join('');
  return { ...alone, code: alone.code.replace(`<${c.name}`, (start) => `${start}${attrs}`) };
}

/** The variants to draw next, per component, in the order tried: only for components none of whose variants drew shown and clean, each variant at most once; its next own variant alone, else its context and sibling variants together. Empty when the trial is done. */
export function nextRound(components: DescribedComponent[], trial: Trial): Map<string, Variant[]> {
  const names = components.map((c) => c.name);
  const byName = new Map(components.map((c) => [c.name, c]));
  const of = (chain: string[]): DescribedComponent[] => chain.flatMap((n) => byName.get(n) ?? []);
  const parents = new Map(names.map((n) => [n, nameParent(n, names)]));
  const chosen = chosenVariants(components, trial);
  const tags = tagsOf(components, trial);
  const inner = firstOf(components, trial, (drawing) => drawing.inner);
  const clean = components.flatMap((c) =>
    (trial.get(c.name) ?? []).flatMap((t) => (t.drawing.clean ? [t.drawing] : [])),
  );
  // Context id to the components some clean drawing lists as providing it, in kit order, each once.
  const provided = new Map<string, Set<number>>();
  for (const d of clean) {
    for (const [n, ids] of Object.entries(d.provides)) {
      const all = provided.get(n) ?? new Set<number>();
      for (const id of ids) all.add(id);
      provided.set(n, all);
    }
  }
  const providing = new Map<number, string[]>();
  for (const n of names) {
    for (const id of provided.get(n) ?? []) providing.set(id, [...(providing.get(id) ?? []), n]);
  }
  // A variant that did not show, missing a context, inside each component that provides the last one
  // missed (the read that threw), innermost; never one its code already holds (its imports name the
  // chain's wrappers too). One that showed read only a context with its default: it gets none.
  const inProviders = (t: Tried): Variant[] => {
    const id = t.drawing.missing.at(-1);
    const inside = outOfChain(of(t.chain), t.example);
    if (t.drawing.shown || id === undefined || inside === undefined) return [];
    return (providing.get(id) ?? [])
      .filter((h) => !inside.imports.includes(h))
      .map((h) => {
        const around = (chosen.get(h)?.chain ?? []).filter((n) => !t.chain.includes(n));
        return wrapped(of([...t.chain, ...around, h]), inside);
      });
  };
  const round = new Map<string, Variant[]>();
  for (const c of components) {
    if (chosen.has(c.name)) continue;
    const tried = trial.get(c.name) ?? [];
    const seen = new Set(tried.map((t) => t.example.code));
    const fresh = (variants: Variant[]): Variant[] =>
      variants.filter((v) => {
        if (seen.has(v.example.code)) return false;
        seen.add(v.example.code);
        return true;
      });
    const tag = tags.get(c.name);
    // What a wrapper holds: an element that takes no text holds its bare form.
    const held = tag !== undefined && NO_TEXT.has(tag) ? c.bare : c.alone;
    const family = of(nameChain(c.name, names));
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
          : htmlChain(c.name, tag, components, tags, inner);
      if (table !== undefined) own.push(wrapped(table, held));
      own.push(wrapped(family, held));
    }
    if (button !== null) own.push(wrapped(family, button));
    if (c.alone !== null) {
      const strings = withStrings(c, c.alone);
      own.push({ example: strings, chain: [] }, wrapped(family, strings));
    }
    // One own variant a round: most draw at an early one, and the rest would only cost pages.
    let next = fresh(own).slice(0, 1);
    if (next.length === 0) {
      // Once its own variants are drawn: inside what provides a context it missed, then inside each sibling that drew.
      const parent = parents.get(c.name);
      const siblings =
        held === null || parent === undefined
          ? []
          : components.flatMap((s) => {
              const drew = chosen.get(s.name);
              return s.name === c.name || parents.get(s.name) !== parent || drew === undefined
                ? []
                : [wrapped([...of(drew.chain), s], held)];
            });
      next = fresh([...tried.flatMap(inProviders), ...siblings]);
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
