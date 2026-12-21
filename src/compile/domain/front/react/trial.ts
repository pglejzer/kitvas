// The trial of a kit's examples: which variants of a component's example the catalog draws next,
// round after round, and which one each component keeps.

import type { DescribedComponent, DescribedExample, DescribedProvider } from '../../described.ts';
import { between, htmlChain, type Wrapper, wrappersOf } from './chains.ts';
import { SRC_SAMPLE } from './example.ts';
import { nameChain, nameParent, pluralTwin } from './family.ts';
import { FETCHES, NO_TEXT, PARENT_TAGS } from './html-content.ts';
import {
  flagsOf,
  withAttrs,
  withButton,
  withDefaults,
  withFlags,
  withOwnFlags,
  withOwnSamples,
  withSamples,
  withStrings,
} from './variants.ts';
import { inWords } from './words.ts';

/** What the catalog drew of one variant. */
export type Drawing = {
  /** The page marked the example shown: nothing threw past the boundary. */
  shown: boolean;
  /** No page error, console error or failed request. */
  clean: boolean;
  /** Kit name to the tag (lower case) of the element its mark landed on, for the names the variant writes that the page shows. */
  tags: Record<string, string>;
  /** The kit names whose element id the page shows as a class under the class probe. */
  classed: string[];
  /** The page shows text or an element with a box. */
  content: boolean;
  /** The page's visible text, each shown text node as written, in document order; `''` on a page not read. */
  text: string;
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

/** The code wrappers write before what they hold, outermost first, and after it. */
function edgesOf(wrappers: Wrapper[]): { opening: string; closing: string } {
  return {
    opening: wrappers.map((w) => w.opening).join(''),
    closing: wrappers
      .map((w) => `</${w.name}>`)
      .reverse()
      .join(''),
  };
}

/** `inner` in each wrapper's opening, outermost first; the wrappers' imports, then the inner's, each once. */
function inWrappers(wrappers: Wrapper[], inner: DescribedExample): DescribedExample {
  const { opening, closing } = edgesOf(wrappers);
  return {
    title: inner.title,
    code: `${opening}${inner.code}${closing}`,
    imports: [...new Set([...wrappers.flatMap((w) => w.imports), ...inner.imports])],
  };
}

/** `inner` in the openings of a chain's components. */
export const inChain = (chain: DescribedComponent[], inner: DescribedExample): DescribedExample =>
  inWrappers(wrappersOf(chain), inner);

/** What `inChain` wrapped in `chain`, its imports kept: undefined when the code does not start with the wrappers' openings and end with their closings. */
function outOfChain(
  chain: DescribedComponent[],
  example: DescribedExample,
): DescribedExample | undefined {
  const { opening, closing } = edgesOf(wrappersOf(chain));
  const { code } = example;
  if (!code.startsWith(opening) || !code.endsWith(closing)) return undefined;
  return { ...example, code: code.slice(opening.length, code.length - closing.length) };
}

/** `inner` in the wrappers; the chain names the components among them, not a bare element (a kit name starts with a capital). */
const wrappedIn = (wrappers: Wrapper[], inner: DescribedExample): Variant => ({
  example: inWrappers(wrappers, inner),
  chain: wrappers.map((w) => w.name).filter((n) => /^[A-Z]/.test(n)),
});

const wrapped = (chain: DescribedComponent[], inner: DescribedExample): Variant =>
  wrappedIn(wrappersOf(chain), inner);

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

/** Component `name` itself shows in the drawing: its mark landed, or its element id as a class. */
export const landed = (drawing: Drawing, name: string): boolean =>
  name in drawing.tags || drawing.classed.includes(name);

const shownClean = (drawing: Drawing): boolean => drawing.shown && drawing.clean;

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** The page of `drawing` shows the words of component `name` as whole words: no letter or digit right before or after them. */
function showsWords(drawing: Drawing, name: string): boolean {
  const words = inWords(name);
  const { text } = drawing;
  for (let at = text.indexOf(words); at >= 0; at = text.indexOf(words, at + 1)) {
    const before = text[at - 1] ?? '';
    const after = text[at + words.length] ?? '';
    if (!WORD_CHAR.test(before) && !WORD_CHAR.test(after)) return true;
  }
  return false;
}

/**
 * Each component's first variant that drew shown and clean where the component landed, or, written
 * unmarked, where the page shows something when its chain-less `alone` did (the probe wrote it), else
 * where the page shows its words (`lateUnmarked` wrote it).
 */
function chosenVariants(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Tried> {
  const chosen = new Map<string, Tried>();
  for (const c of components) {
    const tried = trial.get(c.name) ?? [];
    const probed = tried.some(
      (t) =>
        t.chain.length === 0 &&
        t.example.code === c.alone?.code &&
        shownClean(t.drawing) &&
        t.drawing.content,
    );
    const drew = (drawing: Drawing): boolean =>
      landed(drawing, c.name) ||
      (unmarked.has(c.name) && (probed ? drawing.content : showsWords(drawing, c.name)));
    const one = tried.find(({ drawing }) => shownClean(drawing) && drew(drawing));
    if (one !== undefined) chosen.set(c.name, one);
  }
  return chosen;
}

/** The components whose `alone` drew, none of whose variants is chosen, and not yet probed: to be drawn again with no mark on them. */
export function unmarkedCandidates(
  components: DescribedComponent[],
  trial: Trial,
  probed: ReadonlySet<string>,
): string[] {
  // Every component written unmarked was probed: no unmarked set changes which others are chosen.
  const chosen = chosenVariants(components, trial, new Set());
  return components
    .filter(
      (c) =>
        c.alone !== null &&
        !chosen.has(c.name) &&
        !probed.has(c.name) &&
        trial.get(c.name)?.some((t) => t.chain.length === 0 && t.example.code === c.alone?.code),
    )
    .map((c) => c.name);
}

/**
 * Once the rounds end, the components none of whose variants drew, one of whose shown, clean
 * variants has a page that shows their own words (the trial writes them inside as children or as its
 * button's label): React gives them no element of their own, and what they render is on the page.
 * They are written unmarked with no page drawn. Not covered: a component whose words stay hidden
 * (a closed portal) or that draws only data.
 */
export function lateUnmarked(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): string[] {
  const chosen = chosenVariants(components, trial, unmarked);
  return components
    .filter(
      (c) =>
        !chosen.has(c.name) &&
        trial.get(c.name)?.some((t) => shownClean(t.drawing) && showsWords(t.drawing, c.name)),
    )
    .map((c) => c.name);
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

/** A component's variants of one phase: its own, one a round, then the rest together. */
type Phase = { own: Variant[]; rest: Variant[] };

/** The variants to draw next, per component, in the order tried: only for components none of whose variants is chosen (`unmarked`: the components written with no mark), each variant at most once; phase one's while it offers any, else phase two's. Empty when the trial is done. */
export function nextRound(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Variant[]> {
  const names = components.map((c) => c.name);
  const chosen = chosenVariants(components, trial, unmarked);
  // A component that drew only with its flags on wraps with them on.
  const kit = components.map((c) =>
    c.alone === null ||
    c.opening === null ||
    chosen.get(c.name)?.example.code !== withFlags(c, c.alone).code
      ? c
      : { ...c, opening: withAttrs(c.name, c.opening, flagsOf(c)) },
  );
  const byName = new Map(kit.map((c) => [c.name, c]));
  const of = (chain: string[]): DescribedComponent[] => chain.flatMap((n) => byName.get(n) ?? []);
  const parents = new Map(names.map((n) => [n, nameParent(n, names)]));
  const shownOf = (name: string): Drawing[] =>
    (trial.get(name) ?? []).flatMap((t) => (t.drawing.shown ? [t.drawing] : []));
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
  // chain's wrappers too), and none when its chain already holds a provider of that context: the
  // nearest provider wins, and each was tried alone one level up. One that showed read only a
  // context with its default: it gets none.
  const inProviders = (t: Tried): Variant[] => {
    const id = t.drawing.missing.at(-1);
    const inside = outOfChain(of(t.chain), t.example);
    if (t.drawing.shown || id === undefined || inside === undefined) return [];
    const providers = providing.get(id) ?? [];
    if (t.chain.some((n) => providers.includes(n))) return [];
    return providers
      .filter((h) => !inside.imports.includes(h))
      .map((h) => {
        const around = (chosen.get(h)?.chain ?? []).filter((n) => !t.chain.includes(n));
        return wrapped(of([...t.chain, ...around, h]), inside);
      });
  };
  /** Its drawn tag, what a wrapper holds of it (an element that takes no text, its bare form), its name chain. */
  const shapeOf = (c: DescribedComponent) => {
    const tag = tags.get(c.name);
    const held = tag !== undefined && NO_TEXT.has(tag) ? c.bare : c.alone;
    return { tag, held, family: of(nameChain(c.name, names)) };
  };
  // Phase one: its own variants, then inside what provides a context it missed and inside each
  // sibling that drew.
  const firstPhase = (c: DescribedComponent, tried: Tried[]): Phase => {
    const { tag, held, family } = shapeOf(c);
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
    const parent = parents.get(c.name);
    const siblings =
      held === null || parent === undefined
        ? []
        : kit.flatMap((s) => {
            const drew = chosen.get(s.name);
            return s.name === c.name || parents.get(s.name) !== parent || drew === undefined
              ? []
              : [wrapped([...of(drew.chain), s], held)];
          });
    return { own, rest: [...tried.flatMap(inProviders), ...siblings] };
  };
  // Phase two, once phase one offers nothing, only to a component no chosen chain holds: variants
  // that drawn earlier would take the place of an example phase one finds later.
  const inChains = new Set([...chosen.values()].flatMap((t) => t.chain));
  const secondPhase = (c: DescribedComponent, tried: Tried[]): Phase => {
    if (inChains.has(c.name)) return { own: [], rest: [] };
    const { tag, held, family } = shapeOf(c);
    const own: Variant[] = [];
    // An element that fetches a file draws clean only with one named.
    if (c.alone !== null && tag !== undefined && FETCHES.has(tag)) {
      const code = withAttrs(c.name, c.alone.code, ` src="${SRC_SAMPLE}"`);
      own.push({ example: { ...c.alone, code }, chain: [] });
    }
    // The name chain with the elements the table model puts between its last wrapper and this one.
    const last = family.at(-1);
    const holderTag = last === undefined ? undefined : tags.get(last.name);
    const levels =
      tag === undefined || holderTag === undefined
        ? undefined
        : between(c.name, tag, holderTag, kit, tags);
    if (held !== null && levels !== undefined) {
      own.push(wrappedIn([...wrappersOf(family), ...levels], held));
    }
    // The HTML chain with the bare element where no component draws a level.
    const bareTable =
      tag === undefined || PARENT_TAGS[tag] === undefined
        ? undefined
        : htmlChain(c.name, tag, kit, tags, inner, true);
    if (held !== null && bareTable !== undefined) own.push(wrappedIn(bareTable, held));
    // The last resort, each alone and in the name chain (its optional booleans on): the full
    // example, then flags on, then samples, whose chain has its wrappers' samples too.
    const flagged = family.map(withOwnFlags);
    if (c.alone !== null) {
      const examples = [...(c.full === null ? [] : [c.full]), withFlags(c, c.alone)];
      for (const example of examples) {
        own.push({ example, chain: [] }, wrapped(flagged, example));
      }
      const samples = withSamples(c, c.alone);
      own.push({ example: samples, chain: [] }, wrapped(flagged.map(withOwnSamples), samples));
    }
    // Opened as a person opens it, all together: each variant that showed clean with the initial
    // states of it and its chain on (none written changes nothing, and fresh drops it), then its
    // button with its flags on, alone and in the flagged name chain. A right-click, a matched value
    // or an opened item list is not covered.
    const opened: Variant[] = tried
      .filter((t) => t.drawing.shown && t.drawing.clean)
      .map((t) => ({
        example: {
          ...t.example,
          code: [...of(t.chain), c].reduce((code, m) => withDefaults(m, code), t.example.code),
        },
        chain: t.chain,
      }));
    const button = withButton(c);
    if (button !== null) {
      const on = withFlags(c, button);
      opened.push({ example: on, chain: [] }, wrapped(flagged, on));
    }
    if (c.opening === null) return { own, rest: opened };
    // Holding each component that read a context its shown drawing provides, then around each
    // name child's chosen example whose chain does not hold it already.
    const provides = new Set(shownOf(c.name).flatMap((d) => d.provides[c.name] ?? []));
    const holding = kit.flatMap((m) =>
      m.name === c.name ||
      m.alone === null ||
      !shownOf(m.name).some((d) => d.missing.some((id) => provides.has(id)))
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
    return { own, rest: [...holding, ...children, ...opened] };
  };
  const offered = (phase: (c: DescribedComponent, tried: Tried[]) => Phase) => {
    const round = new Map<string, Variant[]>();
    for (const c of kit) {
      if (chosen.has(c.name)) continue;
      const tried = trial.get(c.name) ?? [];
      const seen = new Set(tried.map((t) => t.example.code));
      const fresh = (variants: Variant[]): Variant[] =>
        variants.filter((v) => {
          if (seen.has(v.example.code)) return false;
          seen.add(v.example.code);
          return true;
        });
      const { own, rest } = phase(c, tried);
      // One own variant a round: most draw at an early one, and the rest would only cost pages.
      let next = fresh(own).slice(0, 1);
      if (next.length === 0) next = fresh(rest);
      if (next.length > 0) round.set(c.name, next);
    }
    return round;
  };
  const first = offered(firstPhase);
  return first.size > 0 ? first : offered(secondPhase);
}

type Kept = { example: DescribedExample | null; open: boolean };

/**
 * Each component's example after the trial (`unmarked`: the components written with no mark), and
 * whether it is open: none of its variants drew and no chosen example holds it where it landed. An
 * open one keeps its first variant that showed clean, as the compiled one may throw; else null.
 */
function keptExamples(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, Kept> {
  const chosen = chosenVariants(components, trial, unmarked);
  const tags = tagsOf(components, trial);
  const kept = new Map<string, Kept>();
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
    // A chosen example that holds it, where it landed.
    const holder = components
      .map((h) => chosen.get(h.name))
      .find((t) => t?.chain.includes(c.name) && landed(t.drawing, c.name));
    const example = (empty ? undefined : own?.example) ?? holder?.example ?? own?.example;
    const clean = trial.get(c.name)?.find((t) => t.drawing.shown && t.drawing.clean);
    kept.set(
      c.name,
      example === undefined
        ? { example: clean?.example ?? null, open: true }
        : { example, open: false },
    );
  }
  return kept;
}

/** Each component's example after the trial (`unmarked`: the components written with no mark); null: the compiled one stays. */
export const chosenExamples = (
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Map<string, DescribedExample | null> =>
  new Map(
    [...keptExamples(components, trial, unmarked)].map(([name, { example }]) => [name, example]),
  );

/** The components left open after the trial, in kit order: none of their variants drew and no chosen example holds them where they landed. */
export const openOf = (
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): string[] =>
  [...keptExamples(components, trial, unmarked)].flatMap(([name, { open }]) =>
    open ? [name] : [],
  );

/** The failing components a provider is judged on: at most `PROVIDER_SAMPLE`, in kit order, none of the provider's own family (its name without a trailing `Provider`, else its whole name). */
export function providerSample(provider: DescribedProvider, failing: string[]): string[] {
  const { name } = provider.import;
  const stem = name.replace(/Provider$/, () => '') || name;
  return failing.filter((name) => !name.startsWith(stem)).slice(0, PROVIDER_SAMPLE);
}
