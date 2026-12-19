// Use case: the trial of `kit compile` for an `npm` or `repo` kit. The examples read from the types
// are drawn in the kit's catalog round after round, by the compiler's rules (`nextRound`), and
// kit.json is written with what drew: a page provider when the kit has none, each component's
// example, and the page sheet with the system's fonts when the page has no font and the kit no base.

import {
  chosenExamples,
  type Described,
  type DescribedExample,
  type DescribedProvider,
  type Drawing,
  firstRound,
  nextRound,
  providerSample,
  type Trial,
  type Variant,
} from '../../compile/index.ts';
import { KitvasError } from '../../shared/index.ts';
import { pageSheet } from '../domain/base/theme-tokens.ts';
import { exampleKey, parseKit } from '../domain/contract.ts';
import type { DrawExamples, DrawnExample } from '../ports/draw.ts';
import type { KitStore } from '../ports/kit-store.ts';
import type { KitWriter } from '../ports/kit-writer.ts';
import { recordOf } from './compile-described.ts';
import { syncGeneratedEntry } from './generated.ts';
import { loadKit } from './load-kit.ts';
import { PAGE } from './new-base.ts';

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
  /**
   * `kept`: the page has a font or the kit a base; `system`: the trial wrote the page sheet with the
   * system's fonts; `none`: no browser.
   */
  base: 'kept' | 'system' | 'none';
};

const NO_BROWSER: TrialReport = {
  browser: false,
  providers: [],
  rounds: 0,
  drawn: 0,
  open: [],
  base: 'none',
};

/** What an example the catalog did not draw (its code does not parse) counts as. */
const MISSED: Drawing = { shown: false, clean: false, tags: {} };

const drew = (one: Drawing): boolean => one.shown && one.clean;

/** Some shown example's page keeps no font of its own, which verify's render step fails. */
const lacksFont = (drawn: DrawnExample[]): boolean => drawn.some((one) => one.shown && !one.font);

/** The keys of a round's variants, `<Name>.1…` in order. */
const keysOf = (round: Map<string, Variant[]>): string[] =>
  [...round].flatMap(([name, variants]) => variants.map((_, index) => exampleKey(name, index)));

/**
 * Tries the examples of kit `id`, which `compileDescribedKit` just wrote from `described`, and
 * writes kit.json with what drew. Without a browser kit.json stays as it is.
 */
export async function trialKit(
  deps: { kits: KitStore; kitWriter: KitWriter; draw: DrawExamples },
  project: string,
  id: string,
  described: Described,
): Promise<TrialReport> {
  const files = deps.kits.read(id);
  if (files === undefined) throw new KitvasError('KIT_NOT_FOUND', { id });
  const raw = recordOf(files.kitJson);
  const runtime = recordOf(raw.runtime);
  const styles = recordOf(runtime.styles);
  const sheets: unknown[] = Array.isArray(styles.files) ? styles.files : [];
  const own: unknown[] = Array.isArray(runtime.providers) ? runtime.providers : [];
  const entries: unknown[] = Array.isArray(raw.components) ? raw.components : [];

  /** kit.json with these providers and style files, and each named component's examples replaced. */
  const write = (
    providers: unknown[],
    examples: Map<string, DescribedExample[]>,
    styleFiles: unknown[] = sheets,
  ): void => {
    const next = {
      ...raw,
      runtime: { ...runtime, providers, styles: { ...styles, files: styleFiles } },
      components: entries.map((one) => {
        const set = examples.get(String(recordOf(one).name));
        return set === undefined ? one : { ...recordOf(one), examples: set };
      }),
    };
    parseKit(next, id);
    const text = `${JSON.stringify(next, null, 2)}\n`;
    if (deps.kitWriter.readText(id, 'kit.json') !== text) {
      deps.kitWriter.writeText(id, 'kit.json', text);
    }
  };
  const none = new Map<string, DescribedExample[]>();

  // Round 0: every compiled example.
  const { components } = described;
  const zero = firstRound(components);
  const first = await deps.draw(project, id, undefined);
  if (first === undefined) return NO_BROWSER;
  let drawn = first;

  // A page provider, only for a kit that has none, judged on failing components outside its family.
  const found = new Map(drawn.map((one): [string, DrawnExample] => [one.key, one]));
  const failing = [...zero.keys()].filter((name) => {
    const one = found.get(exampleKey(name, 0));
    return one === undefined || !drew(one);
  });
  let kept: DescribedProvider | undefined;
  if (own.length === 0 && failing.length > 0) {
    let best = 0;
    for (const candidate of described.providers) {
      const sample = providerSample(candidate, failing);
      if (sample.length === 0) continue;
      write([candidate], none);
      const under = await deps.draw(
        project,
        id,
        sample.map((name) => exampleKey(name, 0)),
      );
      const count = (under ?? []).filter(drew).length;
      if (count > best) {
        best = count;
        kept = candidate;
      }
    }
    // None drew more: one that gives the page its font still helps every example.
    const [page] = drawn;
    if (kept === undefined && page !== undefined && lacksFont(drawn)) {
      for (const candidate of described.providers) {
        write([candidate], none);
        const [under] = (await deps.draw(project, id, [page.key])) ?? [];
        if (under?.font === true) {
          kept = candidate;
          break;
        }
      }
    }
    if (kept !== undefined) {
      write([kept], none);
      drawn = (await deps.draw(project, id, undefined)) ?? drawn;
    }
  }
  const providers = kept === undefined ? own : [kept];

  // The families: each round draws only the variants it tries.
  const trial: Trial = new Map();
  const record = (round: Map<string, Variant[]>, answer: DrawnExample[]): void => {
    const byKey = new Map(answer.map((one): [string, Drawing] => [one.key, one]));
    for (const [name, variants] of round) {
      const tried = trial.get(name) ?? [];
      variants.forEach((variant, index) => {
        tried.push({ ...variant, drawing: byKey.get(exampleKey(name, index)) ?? MISSED });
      });
      trial.set(name, tried);
    }
  };
  record(zero, drawn);
  let rounds = 0;
  let round = nextRound(components, trial);
  while (round.size > 0) {
    write(
      providers,
      new Map(
        [...round].map(([name, variants]): [string, DescribedExample[]] => [
          name,
          variants.map((one) => one.example),
        ]),
      ),
    );
    const answer = await deps.draw(project, id, keysOf(round));
    if (answer === undefined) break;
    record(round, answer);
    rounds += 1;
    round = nextRound(components, trial);
  }

  // The last write: what drew, else the compiled example; the page sheet when the page needs one.
  const chosen = chosenExamples(components, trial);
  const examples = new Map<string, DescribedExample[]>();
  for (const [name, example] of chosen) if (example !== null) examples.set(name, [example]);
  const open = [...zero.keys()].filter((name) => (chosen.get(name) ?? null) === null);
  const based = recordOf(raw.tokens).cssVars !== undefined || sheets.includes(PAGE);
  const system = !based && lacksFont(drawn);
  if (system) deps.kitWriter.writeText(id, PAGE, pageSheet(undefined));
  write(providers, examples, system ? [...sheets, PAGE] : sheets);
  syncGeneratedEntry(deps.kitWriter, loadKit(deps.kits, id));
  return {
    browser: true,
    providers: kept === undefined ? [] : [kept.import.name],
    rounds,
    drawn: zero.size - open.length,
    open,
    base: system ? 'system' : 'kept',
  };
}
