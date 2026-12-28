// The trial of a kit's examples: which variants of a component's example the catalog draws next,
// round after round, and which one each component keeps.

import type {
  DescribedComponent,
  DescribedExample,
  DescribedProvider,
} from '../../../described.ts';
import { outsideInteractive } from './chains.ts';
import { nameChain, nameParent } from './family.ts';
import { firstPhase } from './first-phase.ts';
import { asChosen } from './holder.ts';
import { NO_TEXT } from './html-content.ts';
import { modelRound } from './models.ts';
import { secondPhase } from './second-phase.ts';
import { chosenVariants, firstOf, tagsOf } from './verdicts.ts';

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
  /** The page's error lines that spoil it, as a person reads them. */
  errors: string[];
  /** The page shows text or an element with a box. */
  content: boolean;
  /** The page's visible text, each shown text node as written, in document order; `''` on a page not read. */
  text: string;
  /** The ids of the contexts the page read with no provider above, in read order: the last is the read that threw. */
  missing: number[];
  /** Kit name to the ids of `missing` read in that component or in anything it draws or holds. */
  misses: Record<string, number[]>;
  /** Kit name to the ids of the contexts whose provider stands nearest under it in the drawn tree. */
  provides: Record<string, number[]>;
  /** Kit name written in the example to the ids of the contexts a kit component it draws provides. */
  through: Record<string, number[]>;
  /** Kit name to the distinct tags (lower case) of the elements inside its element. */
  inner: Record<string, string[]>;
  /** The kit names whose mark has a box. */
  drawn: string[];
  /** Kit name to the tag of its first host element in layout, `#text` when a text stands before it, `''` when nothing of it is in layout. */
  rendered: Record<string, string>;
  /** Kit name to what it did to the page outside its own boxes. */
  effects: Record<string, string[]>;
  /** Of `blank`, the kit names whose first element in layout is a live region. */
  silent: string[];
  /** The kit names with something in layout, none of which shows a text, a graphic or a control. */
  blank: string[];
  /** Kit name to the `role` of its first element in layout, for the names whose first element has one. */
  roles: Record<string, string>;
  /** Kit name to the distinct tags of every host element made under it. */
  hosts: Record<string, string[]>;
  /** The page holds a closed `button[aria-expanded="false"]`. */
  expands: boolean;
};

/** What a person does on the page after it settled, before it is read: types the text into the first text field, fires each noted observer and listener. */
export type Act = { type?: string; fire?: true };

/** One example to draw, with the wrappers around the component, outermost first: [] when it stands alone. */
export type Variant = {
  example: DescribedExample;
  chain: string[];
  opens?: true;
  server?: true;
  act?: Act;
  /** One of `modelRound`: where it draws a box it is kept before the compiled example, which may be closed. */
  model?: true;
  /** Drawn around a part that reads what the component gives (`aroundReaders`): where the page shows something it is kept before a variant that shows nothing. */
  holds?: true;
  /** Words the page must show as whole words for this variant to count as drawn: shown and clean with them showing, it counts whether or not a mark landed. */
  shows?: string;
  /** This variant counts as drawn only once React rendered something of the component, or mounted it and the page shows its words (a hidden copy draws the item): never by a landed mark, nor by words where React never mounted it, as what holds it may read it as data. */
  renders?: true;
};

export type Tried = Variant & { drawing: Drawing };

/** Per component name, every variant drawn so far with what it drew, in the order tried; round 0 is its compiled example. */
export type Trial = Map<string, Tried[]>;

/** The failing components a provider is judged on: 24 pages tell a page provider from none at a small cost. */
export const PROVIDER_SAMPLE = 24;

/** A component's variants of one phase: its own, one a round, then the rest, in growing waves. */
export type Phase = { own: Variant[]; rest: Variant[] };

/** What a component's drawn tag says of where it stands: the tag, the example a wrapper holds of it (an element that takes no text, its bare form), its name chain without what may not hold it. */
export type Shape = {
  tag: string | undefined;
  held: DescribedExample | null;
  family: DescribedComponent[];
};

/** A component as its chosen example opens it; `closing` is what closes its opening when that is more than its own end (one kept with an item pushed). */
export type Holder = DescribedComponent & { closing?: string };

/** What `roundOf` computes about the kit before a round's variants are made. */
export type Round = {
  trial: Trial;
  kit: Holder[];
  names: string[];
  of(chain: string[]): Holder[];
  parents: Map<string, string | undefined>;
  chosen: Map<string, Tried>;
  tags: Map<string, string>;
  inner: Map<string, string[]>;
  /** Context id to the components that provide it (`providingOf`), in kit order, each once. */
  providing: Map<number, string[]>;
  /** The components some chosen chain holds. */
  inChains: Set<string>;
  shownOf(name: string): Drawing[];
  shapeOf(c: DescribedComponent): Shape;
};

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

/**
 * Each context's id to the components that provide it in some clean drawing, in kit order, each once:
 * the ones an example wrote there; for a context that only comes from a component others draw
 * themselves, the ones an example wrote around it, as that one alone gives nothing.
 */
function providingOf(components: DescribedComponent[], trial: Trial): Map<number, string[]> {
  const clean = components.flatMap((c) => (trial.get(c.name) ?? []).filter((t) => t.drawing.clean));
  const listed = (idsOf: (one: Tried) => [string, number[]][]): Map<number, string[]> => {
    const found = new Map<number, Set<string>>();
    for (const [name, ids] of clean.flatMap(idsOf)) {
      for (const id of ids) found.set(id, (found.get(id) ?? new Set()).add(name));
    }
    const inOrder = (names: Set<string>): string[] =>
      components.flatMap((c) => (names.has(c.name) ? [c.name] : []));
    return new Map([...found].map(([id, names]) => [id, inOrder(names)]));
  };
  const written = listed(({ example, drawing }) =>
    Object.entries(drawing.provides).filter(([name]) => example.imports.includes(name)),
  );
  return new Map([...listed(({ drawing }) => Object.entries(drawing.through)), ...written]);
}

/** What the trial so far says of the kit (`unmarked`: the components written with no mark). */
export function roundOf(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
): Round {
  const names = components.map((c) => c.name);
  const chosen = chosenVariants(components, trial, unmarked);
  const kit = components.map((c) => asChosen(c, chosen.get(c.name)?.example));
  const byName = new Map(kit.map((c) => [c.name, c]));
  const of = (chain: string[]): Holder[] => chain.flatMap((n) => byName.get(n) ?? []);
  const parents = new Map(names.map((n) => [n, nameParent(n, names)]));
  const shownOf = (name: string): Drawing[] =>
    (trial.get(name) ?? []).flatMap((t) => (t.drawing.shown ? [t.drawing] : []));
  const tags = tagsOf(components, trial);
  const inner = firstOf(components, trial, (drawing) => drawing.inner);
  const providing = providingOf(components, trial);
  const shapeOf = (c: DescribedComponent): Shape => {
    const tag = tags.get(c.name);
    const held = tag !== undefined && NO_TEXT.has(tag) ? c.bare : c.alone;
    return { tag, held, family: outsideInteractive(of(nameChain(c.name, names)), tag, tags) };
  };
  // Phase two comes only to a component no chosen chain holds.
  const inChains = new Set([...chosen.values()].flatMap((t) => t.chain));
  return {
    trial,
    kit,
    names,
    of,
    parents,
    chosen,
    tags,
    inner,
    providing,
    inChains,
    shownOf,
    shapeOf,
  };
}

/** The variants to draw next, per component, in the order tried: `modelRound` first, by itself, so what it opens holds its parts from the start; then only for components none of whose variants is chosen (`unmarked`: the components written with no mark), each variant at most once; phase one's while it offers any, else phase two's. Empty when the trial is done. Only `taking` is offered any: one never drawn would keep phase one going for ever. */
export function nextRound(
  components: DescribedComponent[],
  trial: Trial,
  unmarked: ReadonlySet<string>,
  taking: ReadonlySet<string> = new Set(components.map((c) => c.name)),
): Map<string, Variant[]> {
  const round = roundOf(components, trial, unmarked);
  const models = modelRound(round, taking);
  if (models.size > 0) return models;
  const first = offered(round, taking, firstPhase);
  return first.size > 0 ? first : offered(round, taking, secondPhase);
}

/** What `phase` offers each component of `taking` none of whose variants is chosen: each code once, one own variant, else a wave of the rest. */
function offered(
  round: Round,
  taking: ReadonlySet<string>,
  phase: (round: Round, c: DescribedComponent, tried: Tried[]) => Phase,
): Map<string, Variant[]> {
  const { trial, kit, chosen } = round;
  const next = new Map<string, Variant[]>();
  for (const c of kit) {
    if (chosen.has(c.name) || !taking.has(c.name)) continue;
    const tried = trial.get(c.name) ?? [];
    const seen = new Set(tried.map((t) => t.example.code));
    const fresh = (variants: Variant[]): Variant[] =>
      variants.filter((v) => {
        if (seen.has(v.example.code)) return false;
        seen.add(v.example.code);
        return true;
      });
    const { own, rest } = phase(round, c, tried);
    // One own variant a round: most draw at an early one, and the rest would only cost pages.
    let variants = fresh(own).slice(0, 1);
    // Of the rest at most as many as it has tried: many draw at an early one, and the next round
    // goes on where this one stopped.
    if (variants.length === 0) variants = fresh(rest).slice(0, tried.length);
    if (variants.length > 0) next.set(c.name, variants);
  }
  return next;
}

/** The failing components a provider is judged on: at most `PROVIDER_SAMPLE`, in kit order, none of the provider's own family (its name without a trailing `Provider`, else its whole name). */
export function providerSample(provider: DescribedProvider, failing: string[]): string[] {
  const { name } = provider.import;
  const stem = name.replace(/Provider$/, () => '') || name;
  return failing.filter((name) => !name.startsWith(stem)).slice(0, PROVIDER_SAMPLE);
}
