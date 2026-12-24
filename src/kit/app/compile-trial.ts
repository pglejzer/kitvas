// Use case: the trial of `kit compile` for an `npm` or `repo` kit. The examples read from the types
// are drawn in the kit's catalog round after round, by the compiler's rules (`nextRound`), and
// kit.json is written with what drew: a page provider when the kit has none, each component's
// example, the tokens the pages hold when the kit has none, and the page sheet when the page of an
// example kit.json ends with has no font and the kit no base.
// After a compile with names only what takes part is drawn and written, and no provider is tried and
// no sheet written.

import {
  type Act,
  asWritten,
  chosenExamples,
  type Described,
  type DescribedComponent,
  type DescribedExample,
  type DescribedProvider,
  type Drawing,
  elementRound,
  endRound,
  familyOf,
  firstRound,
  landed,
  lateUnmarked,
  nextRound,
  openedUnmarked,
  openOf,
  outerHelpers,
  partRound,
  providerSample,
  putFirst,
  shownIn,
  type Trial,
  tidyRound,
  unmarkedCandidates,
  type Variant,
  wholeFamily,
} from '../../compile/index.ts';
import { KitvasError } from '../../shared/index.ts';
import { pageSheet } from '../domain/base/theme-tokens.ts';
import { drawnCategory } from '../domain/compiled-entry.ts';
import { exampleKey, parseKit } from '../domain/contract.ts';
import type { DrawExamples, DrawnExample } from '../ports/draw.ts';
import type { KitStore } from '../ports/kit-store.ts';
import type { KitWriter } from '../ports/kit-writer.ts';
import { lifted, type Named, recordOf } from './compile-described.ts';
import { syncGeneratedEntry } from './generated.ts';
import { loadKit } from './load-kit.ts';
import { type BaseFiles, drawnBase, EMPTY_TOKENS, PAGE } from './new-base.ts';

export type TrialReport = {
  /** False when no browser opened: nothing was tried and kit.json is as the compile wrote it. */
  browser: boolean;
  /** The provider the trial put around the page, by name; none when it kept none. */
  providers: string[];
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
  /** How many tokens the kit, which had none, took from the pages. */
  tokens: number;
};

const NO_BROWSER: TrialReport = {
  browser: false,
  providers: [],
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
  roles: {},
  effects: {},
  expands: false,
  classed: [],
  missing: [],
  misses: {},
  provides: {},
  inner: {},
  content: false,
  text: '',
};

/** Component `name` drew in `one`: shown, clean, and it landed. */
const drew = (one: Drawing, name: string): boolean => one.shown && one.clean && landed(one, name);

/** This example's page is shown and keeps no font of its own, which verify's render step fails. */
const lacksFont = (one: DrawnExample): boolean => one.shown && !one.font;

/** A dotted name as a line of text writes it, whatever quotes or marks stand around it. */
const NAME = /[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*/g;

/**
 * The names of the components a notice deprecates: a notice names what it deprecates before its
 * first "is deprecated" or "is legacy" (what stands after it is the replacement), so a line whose
 * subject holds the component's import path (`name`, or `name.member`) as a whole name and none of
 * its props is about the component; one that names a prop is about that prop.
 */
function deprecatedBy(components: DescribedComponent[], lines: string[]): Set<string> {
  const marked = new Set<string>();
  for (const line of lines) {
    const subject = (line.split(/\bis (?:deprecated|legacy)\b/i)[0] ?? '').match(NAME) ?? [];
    // A name that another one of the subject starts with, after a dot, is that one's owner.
    const names = new Set(subject.filter((one) => !subject.some((to) => to.startsWith(`${one}.`))));
    for (const { name, import: from, props } of components) {
      const path = from.member === undefined ? from.name : `${from.name}.${from.member}`;
      if (names.has(path) && !props.some((prop) => names.has(prop.name))) marked.add(name);
    }
  }
  return marked;
}

/** The keys of a round's variants, `<Name>.1…` in order. */
const keysOf = (round: Map<string, Variant[]>): string[] =>
  [...round].flatMap(([name, variants]) => variants.map((_, index) => exampleKey(name, index)));

/**
 * Tries the examples of kit `id`, which `compileDescribedKit` just wrote from `described`, and
 * writes kit.json with what drew, every round drawn in one drawing session closed at the end.
 * Without a browser kit.json stays as it is. `named`: only what takes part is tried, and one that
 * did not draw keeps the entry kit.json held before the compile.
 */
export async function trialKit(
  deps: { kits: KitStore; kitWriter: KitWriter; draw: DrawExamples },
  project: string,
  id: string,
  described: Described,
  named?: Named,
): Promise<TrialReport> {
  const files = deps.kits.read(id);
  if (files === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
  const { components } = described;
  const taking = named?.taking ?? new Set(components.map((one) => one.name));
  const raw = recordOf(files.kitJson);
  const runtime = recordOf(raw.runtime);
  const styles = recordOf(runtime.styles);
  const sheets: unknown[] = Array.isArray(styles.files) ? styles.files : [];
  const own: unknown[] = Array.isArray(runtime.providers) ? runtime.providers : [];
  const entries: unknown[] = Array.isArray(raw.components) ? raw.components : [];
  const helpers: unknown[] = Array.isArray(raw.helpers) ? raw.helpers : [];

  /** The components the trial found to fail only while carrying the mark; every write flags them. */
  const unmarked = new Set<string>();
  /** The categories the drawings named, set once the rounds end; the last write puts them in. */
  const categories = new Map<string, string>();
  /** The entries a write puts back as kit.json held them, by name. */
  const restored = new Map<string, unknown>();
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
      ...(offered.length === 0 ? {} : { helpers: [...helpers, ...offered] }),
      runtime: { ...runtime, providers, styles: { ...styles, files: styleFiles } },
      ...(cssVars === undefined ? {} : { tokens: { ...recordOf(raw.tokens), cssVars } }),
      components: entries.map((one) => {
        const name = String(recordOf(one).name);
        if (!taking.has(name)) return one;
        if (restored.has(name)) return restored.get(name);
        const set = examples.get(name);
        const next = set === undefined ? one : { ...recordOf(one), examples: set.map(lifted) };
        const noted = marked.has(name) ? { ...recordOf(next), deprecated: true } : next;
        const category = categories.get(name);
        const typed = category === undefined ? noted : { ...recordOf(noted), category };
        return unmarked.has(name) ? { ...recordOf(typed), unmarked: true } : typed;
      }),
    };
    parseKit(next, id);
    const text = `${JSON.stringify(next, null, 2)}\n`;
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
    let drawn = await session.draw(named === undefined ? undefined : keysOf(zero));

    // A page provider, only for a kit with none and never with names, judged on the components
    // outside its family that failed, or that draw and read custom properties nothing sets
    // (`unresolved`).
    const found = new Map(drawn.map((one): [string, DrawnExample] => [one.key, one]));
    const names = [...zero.keys()];
    const first = (name: string): DrawnExample | undefined => found.get(exampleKey(name, 0));
    const shown = names.flatMap((name) => {
      const one = first(name);
      return one !== undefined && drew(one, name) ? [one] : [];
    });
    const pool = names.filter((name) => {
      const one = first(name);
      return one === undefined || !drew(one, name) || one.unresolved > 0;
    });
    let kept: DescribedProvider | undefined;
    if (named === undefined && own.length === 0 && pool.length > 0) {
      let best: { total: number; count: number; light: number } | undefined;
      for (const candidate of described.providers) {
        const sample = providerSample(candidate, pool);
        if (sample.length === 0) continue;
        // One not named for a provider is a candidate only while none named for one is kept (the
        // name is the package's own statement that it gives context), and then when its clean
        // drawing gives a context that examples of at least two families miss (one family's need is
        // met by its own wrapper), or when its own example, its own mark landed, reads at most half
        // the unset names most examples do (it sets them); a count read with no marked element says
        // nothing.
        const name = candidate.import.name;
        if (!name.endsWith('Provider')) {
          if (kept?.import.name.endsWith('Provider')) continue;
          const home = first(name);
          const homeDrew = home !== undefined && drew(home, name);
          const gives = homeDrew ? (home.provides[name] ?? []) : [];
          const needing = sample.filter((one) =>
            first(one)?.missing.some((id) => gives.includes(id)),
          );
          const lighter =
            homeDrew &&
            name in home.tags &&
            shown.filter((one) => one.unresolved > 0 && one.unresolved >= home.unresolved * 2)
              .length *
              2 >
              shown.length;
          if (new Set(needing.map((one) => familyOf(one, names))).size < 2 && !lighter) continue;
        }
        write([candidate], none);
        const under = new Map(
          (await session.draw(sample.map((one) => exampleKey(one, 0)))).map(
            (one): [string, DrawnExample] => [one.key, one],
          ),
        );
        // `count`: examples that drew now, their component landed (a provider that drops its
        // children shows the page and scores nothing). `fixed`: of those, the ones that failed
        // before. `before` and `total`: the unset names of the sampled examples that drew before,
        // and now. A provider must show its children: an example that drew before and does not
        // now stopped drawing (`regressed`).
        let count = 0;
        let fixed = 0;
        let before = 0;
        let total = 0;
        let light = 0;
        let regressed = false;
        for (const one of sample) {
          const was = first(one);
          const now = under.get(exampleKey(one, 0));
          const draws = now !== undefined && drew(now, one);
          if (draws) count += 1;
          if (was !== undefined && drew(was, one)) {
            before += was.unresolved;
            if (now !== undefined && draws) {
              total += now.unresolved;
              light += now.lightness;
            } else regressed = true;
          } else if (draws) {
            fixed += 1;
          }
        }
        // A theme sets most of the names the page reads unset: the total falls to at most half.
        if (regressed || (fixed === 0 && (total >= before || total * 2 > before))) continue;
        if (
          best === undefined ||
          total < best.total ||
          (total === best.total &&
            (count > best.count || (count === best.count && light > best.light)))
        ) {
          best = { total, count, light };
          kept = candidate;
        }
      }
      if (kept !== undefined) {
        write([kept], none);
        drawn = await session.draw(undefined);
      }
    }
    const providers = kept === undefined ? own : [kept];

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
          const drawing = spoiled ? { ...one, clean: false } : one;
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
    // family drawn whole for what is still mounted and empty, then the places left for a part, twice.
    for (const last of [endRound, wholeFamily, partRound, partRound]) {
      const ending = taken(last(components, trial, unmarked));
      if (ending.size > 0) await play(ending);
    }
    // Then the tidy rounds: an example kept in a component of another family gives way to a plainer
    // one. A part follows once its holder is tidy; three passes are enough for it.
    for (let pass = 0; pass < 3; pass++) {
      const tidier = tidyRound(components, trial, unmarked);
      if (tidier.size === 0) break;
      await play(tidier);
      putFirst(trial, tidier);
    }
    // Then an open component React rendered something of, or whose words the page shows, is
    // written unmarked.
    for (const name of lateUnmarked(components, trial, unmarked)) unmarked.add(name);
    // What each one draws itself, read before one that drew only words is given an element to hold.
    const looks = shownIn(components, trial, unmarked);
    const held = elementRound(components, trial, unmarked);
    if (held.size > 0) await play(held);

    // The last write: what drew, else the entry held with names, else the first clean variant, else
    // the compiled example; the page sheet when the page needs one.
    const undrawn = openOf(components, trial, unmarked);
    for (const [name, entry] of named?.held ?? []) {
      if (undrawn.includes(name)) restored.set(name, entry);
    }
    const chosen = chosenExamples(components, trial, unmarked);
    const examples = new Map<string, DescribedExample[]>();
    for (const [name, example] of chosen) {
      if (example === null || !taking.has(name) || restored.has(name)) continue;
      examples.set(name, [example]);
    }
    const open = undrawn.filter((name) => zero.has(name));
    // A component whose category stayed open as `display` takes what its drawing names.
    for (const { name, open: places } of components) {
      if (!taking.has(name)) continue;
      const look = looks.get(name);
      const entry = recordOf(entries.find((each) => recordOf(each).name === name));
      const category = look && drawnCategory(look.tag, look.role, look.hosts);
      if (category && places.includes('category') && entry.category === 'display') {
        categories.set(name, category);
      }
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
    // A kit with no token takes those of the theme its pages hold.
    const theme =
      named === undefined && deps.kitWriter.readText(id, EMPTY_TOKENS.path) === EMPTY_TOKENS.text
        ? drawnBase(
            drawn.filter((one) => one.shown).map((one) => one.root),
            components.map((one) => one.name),
          )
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
      providers: kept === undefined ? [] : [kept.import.name],
      rounds,
      drawn: zero.size - open.length,
      open,
      categorised: [...categories.keys()],
      base: system ? 'system' : 'kept',
      tokens: theme?.count ?? 0,
    };
  } finally {
    await session.close();
  }
}
