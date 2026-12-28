// Use case: the trial of `kit compile` for an `npm` or `repo` kit. The examples read from the types
// are drawn in the kit's catalog round after round, by the compiler's rules (`nextRound`), and
// kit.json is written with what drew: the page providers it needs, each component's example, the icon
// and font sheets the pages lack and a package of the project has, the package's theme as tokens when
// the kit has none, and the page sheet when the page of an example kit.json ends with has no font and
// the kit no base.
// After a compile with names only what takes part is drawn and written, and no provider is tried and
// no sheet written.

import {
  type Act,
  asWritten,
  boxRound,
  chosenExamples,
  type Described,
  type DescribedExample,
  type Drawing,
  elementRound,
  endRound,
  firstRound,
  lateUnmarked,
  nextRound,
  openedUnmarked,
  openOf,
  outerHelpers,
  partRound,
  putFirst,
  shownIn,
  standsLoose,
  type Trial,
  tidyRound,
  unmarkedCandidates,
  type Variant,
  wholeFamily,
} from '../../compile/index.ts';
import { KitvasError } from '../../shared/index.ts';
import { pageSheet } from '../domain/base/theme-tokens.ts';
import { drawnFields } from '../domain/compiled-entry.ts';
import { exampleKey, parseKit } from '../domain/contract.ts';
import { deprecatedBy } from '../domain/described/deprecated.ts';
import type { RootAround } from '../domain/described/root-base.ts';
import { withPackages } from '../domain/sources.ts';
import type { DrawExamples, DrawnExample } from '../ports/draw.ts';
import type { KitStore } from '../ports/kit-store.ts';
import type { KitWriter } from '../ports/kit-writer.ts';
import type { ProjectSetup } from '../ports/project-files.ts';
import { lifted, type Named, recordOf } from './compile-described.ts';
import { syncGeneratedEntry } from './generated.ts';
import { withLackingSheets } from './lacking-sheets.ts';
import { loadKit } from './load-kit.ts';
import {
  type BaseFiles,
  drawnBase,
  EMPTY_TOKENS,
  exportedBase,
  PAGE,
  packagesOf,
} from './new-base.ts';
import { heldProviders, wrapPages } from './trial-provider.ts';

export type TrialReport = {
  /** False when no browser opened: nothing was tried and kit.json is as the compile wrote it. */
  browser: boolean;
  /** The providers the trial put around the page, by name. */
  providers: string[];
  /** The props of those that hold no fixed value in the root file. */
  unset: string[];
  /** The root file's providers of other packages that no example needed, by name. */
  left: string[];
  /** The rounds after round 0. */
  rounds: number;
  /** How many components have an example that drew. */
  drawn: number;
  /** The components none of whose variants drew: their compiled example stays. */
  open: string[];
  /** The components whose category was `display` with the place open, and what they drew now names one. */
  categorised: string[];
  /**
   * `kept`: the page has a font or the kit a base; `system`: the trial wrote the page sheet, with
   * the font of the theme it read or else the system's; `none`: no browser. Always `kept` with names.
   */
  base: 'kept' | 'system' | 'none';
  /** How many tokens the kit, which had none, took from the pages or the package's exports. */
  tokens: number;
};

const NO_BROWSER: TrialReport = {
  browser: false,
  providers: [],
  unset: [],
  left: [],
  rounds: 0,
  drawn: 0,
  open: [],
  categorised: [],
  base: 'none',
  tokens: 0,
};

/** What an example the catalog did not draw (its code does not parse) counts as. */
const MISSED: Drawing = {
  shown: false,
  clean: false,
  errors: [],
  tags: {},
  drawn: [],
  rendered: {},
  hosts: {},
  silent: [],
  blank: [],
  roles: {},
  effects: {},
  expands: false,
  classed: [],
  missing: [],
  misses: {},
  provides: {},
  through: {},
  inner: {},
  content: false,
  text: '',
};

/** How often at most `partRound` is played: each time a part goes one context deeper. */
const PART_ROUNDS = 8;

/** This example's page is shown and keeps no font of its own, which verify's render step fails. */
const lacksFont = (one: DrawnExample): boolean => one.shown && !one.font;

/** The keys of a round's variants, `<Name>.1…` in order. */
const keysOf = (round: Map<string, Variant[]>): string[] =>
  [...round].flatMap(([name, variants]) => variants.map((_, index) => exampleKey(name, index)));

/**
 * Tries the examples of kit `id`, which `compileDescribedKit` just wrote from `described`, and
 * writes kit.json with what drew, every round drawn in one drawing session closed at the end.
 * Without a browser kit.json stays as it is. `named`: only what takes part is tried, and one that
 * did not draw keeps the entry kit.json held before the compile. `around`: the root file's providers.
 */
export async function trialKit(
  deps: {
    kits: KitStore;
    kitWriter: KitWriter;
    draw: DrawExamples;
    projectFiles(project: string): ProjectSetup;
  },
  project: string,
  id: string,
  described: Described,
  named?: Named,
  around: RootAround[] = [],
): Promise<TrialReport> {
  const files = deps.kits.read(id);
  if (files === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
  const { components } = described;
  const taking = named?.taking ?? new Set(components.map((one) => one.name));
  const raw = recordOf(files.kitJson);
  /** With the sheets the pages lack, once every example is drawn. */
  let runtime = recordOf(raw.runtime);
  const { files: listed } = recordOf(runtime.styles);
  const sheets: unknown[] = Array.isArray(listed) ? listed : [];
  const rooted = around.map((one) => one.provider);
  const own = heldProviders(runtime.providers, rooted);
  const entries: unknown[] = Array.isArray(raw.components) ? raw.components : [];
  /** The package's functions the trial calls to show a component. */
  const calls = new Set<unknown>(
    components.flatMap((c) => c.pushes ?? []).flatMap(({ of, path }) => (of === '' ? path[0] : [])),
  );
  const had: unknown[] = Array.isArray(raw.helpers) ? raw.helpers : [];
  // The compile before one with names took out of the kit each call no example makes.
  const helpers = [
    ...had,
    ...described.helpers.filter(
      ({ name }) => calls.has(name) && !had.some((one) => recordOf(one).name === name),
    ),
  ];

  /** The components the trial found to fail only while carrying the mark; every write flags them. */
  const unmarked = new Set<string>();
  /** What the drawings add to the entries, set once the rounds end; the last write puts it in. */
  const drawnAs = new Map<string, ReturnType<typeof drawnFields>>();
  /** The entries a write puts back as kit.json held them, by name. */
  const restored = new Map<string, unknown>();
  const disk = deps.projectFiles(files.project ?? project);
  /** The map of the tokens read from the pages, for the last write. */
  let cssVars: BaseFiles['cssVars'] | undefined;

  /** kit.json with these providers and style files, and each named component's examples replaced. */
  const write = (
    providers: unknown[],
    examples: Map<string, DescribedExample[]>,
    styleFiles: unknown[] = sheets,
    marked: ReadonlySet<string> = new Set(),
  ): void => {
    // A component of the package a part is passed on from is offered only while an example written
    // here imports it; after a compile with names the kit may offer it already.
    const offered = outerHelpers(
      components,
      new Set([...examples.values()].flat().flatMap((one) => one.imports)),
    ).filter(({ name }) => !helpers.some((one) => recordOf(one).name === name));
    const next = {
      ...raw,
      runtime: {
        ...runtime,
        packages: withPackages(
          runtime.packages,
          packagesOf(
            disk,
            rooted.filter((one) => providers.includes(one)).map((one) => one.import.from),
          ),
        ),
        providers,
        styles: { ...recordOf(runtime.styles), files: styleFiles },
      },
      ...(cssVars === undefined ? {} : { tokens: { ...recordOf(raw.tokens), cssVars } }),
      components: entries.map((one) => {
        const name = String(recordOf(one).name);
        if (!taking.has(name)) return one;
        if (restored.has(name)) return restored.get(name);
        const set = examples.get(name);
        const next = set === undefined ? one : { ...recordOf(one), examples: set.map(lifted) };
        const noted = marked.has(name) ? { ...recordOf(next), deprecated: true } : next;
        const typed = { ...recordOf(noted), ...drawnAs.get(name) };
        return unmarked.has(name) ? { ...typed, unmarked: true } : typed;
      }),
    };
    // A call that no example makes showed nothing: it is none of what the kit offers.
    const made = new Set<unknown>(
      parseKit(next, id).components.flatMap((c) => c.examples.flatMap((one) => one.imports)),
    );
    const kept = helpers.filter((one) => {
      const { name } = recordOf(one);
      return !calls.has(name) || made.has(name);
    });
    const text = `${JSON.stringify({ ...next, helpers: [...kept, ...offered] }, null, 2)}\n`;
    if (deps.kitWriter.readText(id, 'kit.json') !== text) {
      deps.kitWriter.writeText(id, 'kit.json', text);
    }
  };
  const none = new Map<string, DescribedExample[]>();

  // One drawing session for every round, so the pages it keeps serve them all.
  const session = await deps.draw(project, id);
  if (session === undefined) {
    if (named !== undefined) {
      for (const [name, entry] of named.held) restored.set(name, entry);
      write(own, none);
      syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));
    }
    return NO_BROWSER;
  }
  try {
    /** A round without the components that do not take part. */
    const taken = (round: Map<string, Variant[]>): Map<string, Variant[]> =>
      new Map([...round].filter(([name]) => taking.has(name)));
    // Round 0: every compiled example.
    const zero = taken(firstRound(components));
    const first = await session.draw(named === undefined ? undefined : keysOf(zero));

    // The page providers, never with names.
    const { providers, kept, drawn } =
      named === undefined
        ? await wrapPages(
            { own, around: rooted, candidates: described.providers },
            [...zero.keys()],
            first,
            (tried, keys) => {
              write(tried, none);
              return session.draw(keys);
            },
          )
        : { providers: own, kept: [], drawn: first };
    if (named === undefined) {
      runtime = withLackingSheets(
        disk,
        runtime,
        drawn.map((one) => one.lacking),
      );
    }

    // The families: each round draws only the variants it tries.
    const trial: Trial = new Map();
    const notices: string[] = [];
    /** The drawings kept in the trial whose page is shown and keeps no font. */
    const fontless = new Set<Drawing>();
    const record = (round: Map<string, Variant[]>, answer: DrawnExample[]): void => {
      for (const one of answer) notices.push(...one.deprecations);
      const byKey = new Map(answer.map((one): [string, DrawnExample] => [one.key, one]));
      for (const [name, variants] of round) {
        const tried = trial.get(name) ?? [];
        variants.forEach((variant, index) => {
          const seen = byKey.get(exampleKey(name, index));
          const one: Drawing = seen ?? MISSED;
          // A page that warns of another component deprecated is no drawing for this one.
          const marked = deprecatedBy(components, seen?.deprecations ?? []);
          const spoiled = [...marked].some((other) => other !== name);
          const loose = standsLoose(name, variant.example.code, seen?.tags[name]);
          const drawing = spoiled || loose ? { ...one, clean: false } : one;
          if (seen !== undefined && lacksFont(seen)) fontless.add(drawing);
          tried.push({ ...variant, drawing });
        });
        trial.set(name, tried);
      }
    };
    /**
     * Draws the `alone` of every component that failed and was not probed yet, all with no mark at
     * once: one that then draws shown and clean, its page showing something, failed only for the
     * mark, and is written `unmarked`.
     */
    const probed = new Set<string>();
    const probe = async (): Promise<void> => {
      const named = unmarkedCandidates(components, trial, probed);
      const asked = new Map<string, Variant[]>();
      for (const c of components) {
        if (c.alone !== null && named.includes(c.name)) {
          asked.set(c.name, [{ example: c.alone, chain: [] }]);
        }
      }
      if (asked.size === 0) return;
      for (const name of asked.keys()) {
        probed.add(name);
        unmarked.add(name);
      }
      write(
        providers,
        new Map([...asked].map(([name, variants]) => [name, variants.map((one) => one.example)])),
      );
      const answer = await session.draw(keysOf(asked));
      record(asked, answer);
      const shows = new Set(
        answer.filter((one) => one.shown && one.clean && one.content).map((one) => one.key),
      );
      for (const name of asked.keys()) if (!shows.has(exampleKey(name, 0))) unmarked.delete(name);
    };
    /** Writes a round's variants as their components' examples and draws them, each page with what its variant does on it. */
    const play = async (round: Map<string, Variant[]>): Promise<void> => {
      write(
        providers,
        new Map(
          [...round].map(([name, variants]): [string, DescribedExample[]] => [
            name,
            variants.map(asWritten),
          ]),
        ),
      );
      const acts = new Map(
        [...round].flatMap(([name, variants]) =>
          variants.flatMap((one, index): [string, Act][] =>
            one.act === undefined ? [] : [[exampleKey(name, index), one.act]],
          ),
        ),
      );
      record(round, await session.draw(keysOf(round), acts));
      rounds += 1;
    };
    record(zero, drawn);
    await probe();
    let rounds = 0;
    let round = nextRound(components, trial, unmarked, taking);
    while (round.size > 0) {
      await play(round);
      for (const name of openedUnmarked(components, trial, unmarked)) unmarked.add(name);
      await probe();
      round = nextRound(components, trial, unmarked, taking);
    }
    // Once no round is left, the end rounds: the last variants of what is still open, then the
    // family drawn whole for what is still mounted and empty, the places left for a part, until there
    // is none, and more props for what is kept with no box, or with an empty one.
    const places = Array.from({ length: PART_ROUNDS }, () => partRound);
    for (const last of [endRound, wholeFamily, ...places, boxRound]) {
      const ending = taken(last(components, trial, unmarked));
      if (ending.size > 0) await play(ending);
    }
    // Then the tidy rounds, plainer places; a part follows once its holder is tidy, in three passes.
    for (let pass = 0; pass < 3; pass++) {
      const tidier = tidyRound(components, trial, unmarked);
      if (tidier.size === 0) break;
      await play(tidier);
      putFirst(trial, tidier);
    }
    // Then an open component React rendered some of, or whose words show, is written unmarked.
    for (const name of lateUnmarked(components, trial, unmarked)) unmarked.add(name);
    // What each one draws itself, read before one that drew only words is given an element to hold.
    const looks = shownIn(components, trial, unmarked);
    const held = elementRound(components, trial, unmarked);
    if (held.size > 0) await play(held);

    /** The example each component keeps now, of those a write replaces. */
    const keptNow = (): Map<string, DescribedExample[]> =>
      new Map(
        [...chosenExamples(components, trial, unmarked)].flatMap(
          ([name, example]): [string, DescribedExample[]][] =>
            example === null || !taking.has(name) || restored.has(name) ? [] : [[name, [example]]],
        ),
      );
    // Then the package's types judge what is kept, as verify does: the drawing of a refused example
    // is not clean, the choice is made again, and what is newly kept is asked too, three times at
    // most. Where that would leave a component open, the refused one gets its first choice back.
    const spoiled = new Map<string, Drawing[]>();
    const standing = new Set<string>();
    for (let pass = 0; pass < 3; pass++) {
      const asked = keptNow();
      write(providers, asked);
      syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));
      const refused = await session.refused();
      const lacking = openOf(components, trial, unmarked);
      let again = false;
      for (const [name, [example]] of asked) {
        if (!refused.includes(exampleKey(name, 0))) continue;
        if (standing.has(name) || lacking.includes(name)) continue;
        const drawings = (trial.get(name) ?? [])
          .filter((t) => t.drawing.clean && t.example.code === example?.code)
          .map((t) => t.drawing);
        if (drawings.length === 0) continue;
        const all = [...(spoiled.get(name) ?? []), ...drawings];
        spoiled.set(name, all);
        for (const one of drawings) one.clean = false;
        if (openOf(components, trial, unmarked).length > lacking.length) {
          for (const one of all) one.clean = true;
          standing.add(name);
        } else again = true;
      }
      if (!again) break;
    }

    // The last write: what drew, else the entry held with names, else the first clean variant, else
    // the compiled example; the page sheet when the page needs one.
    const undrawn = openOf(components, trial, unmarked);
    for (const [name, entry] of named?.held ?? []) {
      if (undrawn.includes(name)) restored.set(name, entry);
    }
    const examples = keptNow();
    const open = undrawn.filter((name) => zero.has(name));
    for (const one of components) {
      if (!taking.has(one.name)) continue;
      const entry = recordOf(entries.find((each) => recordOf(each).name === one.name));
      drawnAs.set(one.name, drawnFields(one, entry, looks.get(one.name)));
    }
    const based = recordOf(raw.tokens).cssVars !== undefined || sheets.includes(PAGE);
    // As verify draws it: the examples kit.json ends with, a component's written one, else its
    // compiled one (one written with another's example is that example's code).
    const codes = new Set(
      components.flatMap((c) => {
        const code = (examples.get(c.name)?.[0] ?? c.example)?.code;
        return code === undefined ? [] : [code];
      }),
    );
    const system =
      named === undefined &&
      !based &&
      [...trial.values()].some((all) =>
        all.some((t) => codes.has(t.example.code) && fontless.has(t.drawing)),
      );
    // A kit with no token takes those of the theme its pages hold, else its package exports.
    const pages = drawn.filter((one) => one.shown);
    const roots = pages.map((one) => one.root);
    const theme =
      named === undefined && deps.kitWriter.readText(id, EMPTY_TOKENS.path) === EMPTY_TOKENS.text
        ? (drawnBase(
            roots,
            components.map((one) => one.name),
          ) ??
          exportedBase(
            await session.exported(),
            roots,
            pages.flatMap((one) => one.paints),
          ))
        : undefined;
    cssVars = theme?.cssVars;
    for (const { path, text } of theme?.files ?? [{ path: PAGE, text: pageSheet(undefined) }]) {
      if (path !== PAGE || system) deps.kitWriter.writeText(id, path, text);
    }
    write(
      providers,
      examples,
      system ? [...sheets, PAGE] : sheets,
      deprecatedBy(components, notices),
    );
    syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));
    return {
      browser: true,
      providers: kept.map((one) => one.import.name),
      unset: around.flatMap((one) => (kept.includes(one.provider) ? one.open : [])),
      left: rooted.filter((one) => !providers.includes(one)).map((one) => one.import.name),
      rounds,
      drawn: zero.size - open.length,
      open,
      categorised: [...drawnAs].filter(([, one]) => one.category).map(([name]) => name),
      base: system ? 'system' : 'kept',
      tokens: theme?.count ?? 0,
    };
  } finally {
    await session.close();
  }
}
